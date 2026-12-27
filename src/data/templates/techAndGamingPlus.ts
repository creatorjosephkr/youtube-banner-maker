import { CANVAS_HEIGHT, CANVAS_WIDTH } from '../../types/editor';
import type { StarterTemplate } from '../starterTemplates';
import { circleLayer, f, makeDoc, rectLayer, svgLayer, textLayer } from './helpers';

// +16 templates: 테크·IT (+4), 게임·라이브 (+4), 음악·오디오 (+4), 자동차·취미 (+4)
export const TECH_AND_GAMING_PLUS_TEMPLATES: StarterTemplate[] = [
  // === 테크 · IT (+4) ===
  {
    id: 'tech-cyber-bento',
    category: '테크 · IT',
    name: '사이버 벤토 그리드',
    description: '다크 옵시디언 + 네온 라임/시안 벤토 카드 레이아웃',
    create: () =>
      makeDoc(
        '사이버 벤토 테크',
        { mode: 'gradient', color1: '#070B12', color2: '#111827', gradientAngle: 135 },
        [
          svgLayer(
            '벤토 배경 글로우 & 도트',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<defs>
               <pattern id="tbd" width="48" height="48" patternUnits="userSpaceOnUse">
                 <circle cx="2" cy="2" r="1.5" fill="rgba(148,163,184,0.18)"/>
               </pattern>
               <radialGradient id="tbg1" cx="25%" cy="35%" r="35%">
                 <stop offset="0%" stop-color="rgba(163,230,53,0.22)"/>
                 <stop offset="100%" stop-color="rgba(163,230,53,0)"/>
               </radialGradient>
               <radialGradient id="tbg2" cx="80%" cy="65%" r="38%">
                 <stop offset="0%" stop-color="rgba(34,211,238,0.24)"/>
                 <stop offset="100%" stop-color="rgba(34,211,238,0)"/>
               </radialGradient>
             </defs>
             <rect width="2560" height="1440" fill="url(#tbd)"/>
             <rect width="2560" height="1440" fill="url(#tbg1)"/>
             <rect width="2560" height="1440" fill="url(#tbg2)"/>`,
            2560,
            1440
          ),
          rectLayer('메인 벤토 카드', 540, 540, 960, 360, 'rgba(15,23,42,0.88)', 28, 'rgba(163,230,53,0.45)', 2),
          rectLayer('우측 상단 카드', 1524, 540, 496, 168, 'rgba(15,23,42,0.85)', 24, 'rgba(34,211,238,0.45)', 2),
          rectLayer('우측 하단 좌 카드', 1524, 732, 236, 168, 'rgba(163,230,53,0.14)', 24, '#A3E635', 2),
          rectLayer('우측 하단 우 카드', 1784, 732, 236, 168, 'rgba(34,211,238,0.14)', 24, '#22D3EE', 2),
          textLayer('상단 뱃지', 'NEXT-GEN GADGETS', 588, 578, 340, 40, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 20,
            color: '#070B12',
            align: 'center',
            boxEnabled: true,
            boxColor: '#A3E635',
            boxPaddingX: 16,
            boxPaddingY: 6,
            boxRadius: 20,
          }),
          textLayer('채널명', 'HYPER TECH', 584, 636, 870, 120, {
            ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'),
            fontSize: 100,
            color: '#FFFFFF',
            useGradient: true,
            gradientColorEnd: '#22D3EE',
            gradientAngle: 90,
          }),
          textLayer('설명', '실측 벤치마크 · 신제품 언박싱 · AI 툴 심층 리뷰', 588, 774, 870, 48, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#CBD5E1',
          }),
          textLayer('우상 라벨', 'UPLOAD SCHEDULE', 1560, 574, 420, 32, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 20,
            color: '#22D3EE',
            letterSpacing: 3,
          }),
          textLayer('우상 일정', '수 · 토 PM 07:00', 1560, 616, 420, 54, {
            ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'),
            fontSize: 38,
            color: '#FFFFFF',
          }),
          textLayer('스펙1', '4K\n60FPS', 1544, 766, 196, 102, {
            ...f('AM_Jalnan', '여기어때 잘난체'),
            fontSize: 36,
            color: '#A3E635',
            align: 'center',
            lineHeight: 1.2,
          }),
          textLayer('스펙2', '100%\n내돈내산', 1804, 766, 196, 102, {
            ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'),
            fontSize: 34,
            color: '#22D3EE',
            align: 'center',
            lineHeight: 1.25,
          }),
        ]
      ),
  },
  {
    id: 'tech-apple-keynote',
    category: '테크 · IT',
    name: '키노트 · 티타늄 오로라',
    description: '미니멀 다크 티타늄 배경, 중앙 빛줄기, 프리미엄 타이포',
    create: () =>
      makeDoc(
        '키노트 티타늄',
        { mode: 'gradient', color1: '#050507', color2: '#14151C', gradientAngle: 180 },
        [
          svgLayer(
            '티타늄 오로라 링',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<defs>
               <radialGradient id="tk1" cx="50%" cy="50%" r="36%">
                 <stop offset="0%" stop-color="rgba(167,139,250,0.32)"/>
                 <stop offset="50%" stop-color="rgba(56,189,248,0.14)"/>
                 <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
               </radialGradient>
             </defs>
             <rect width="2560" height="1440" fill="url(#tk1)"/>
             <ellipse cx="1280" cy="720" rx="680" ry="215" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="2"/>
             <ellipse cx="1280" cy="720" rx="540" ry="165" fill="none" stroke="rgba(167,139,250,0.22)" stroke-width="1.5"/>`,
            2560,
            1440
          ),
          textLayer('키커', 'DESIGN  ·  HARDWARE  ·  ECOSYSTEM', 640, 594, 1280, 36, {
            ...f('AM_SUIT_Regular', '수트 (SUIT)'),
            fontSize: 22,
            color: '#A1A1AA',
            letterSpacing: 7,
            align: 'center',
          }),
          textLayer('채널명', 'TITANIUM STUDIO', 600, 646, 1360, 122, {
            ...f('AM_BookkGothic_Bold', '부크크 고딕 B'),
            fontSize: 98,
            color: '#F8FAFC',
            useGradient: true,
            gradientColorEnd: '#C4B5FD',
            gradientAngle: 90,
            align: 'center',
            letterSpacing: 6,
          }),
          textLayer('설명', '미니멀리스트를 위한 IT 기기 & 워크플로우 인사이트', 640, 786, 1280, 44, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#D4D4D8',
            align: 'center',
          }),
        ]
      ),
  },
  {
    id: 'tech-desk-setup',
    category: '테크 · IT',
    name: '데스크 셋업 · 웜 우드 LED',
    description: '월넛 브라운 + 앰버 무드등, 좌측 모니터 프레임 일러스트',
    create: () =>
      makeDoc(
        '데스크 셋업 웜우드',
        { mode: 'gradient', color1: '#1A1412', color2: '#2C211B', gradientAngle: 120 },
        [
          svgLayer(
            '앰버 조명 & 모니터 실루엣',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<defs>
               <radialGradient id="lamp" cx="28%" cy="46%" r="30%">
                 <stop offset="0%" stop-color="rgba(251,191,36,0.28)"/>
                 <stop offset="100%" stop-color="rgba(251,191,36,0)"/>
               </radialGradient>
             </defs>
             <rect width="2560" height="1440" fill="url(#lamp)"/>
             <rect x="560" y="556" width="440" height="254" rx="18" fill="#111114" stroke="#D97706" stroke-width="5"/>
             <rect x="582" y="578" width="396" height="210" rx="8" fill="#1F242D"/>
             <line x1="630" y1="632" x2="860" y2="632" stroke="#FBBF24" stroke-width="8" stroke-linecap="round"/>
             <line x1="630" y1="672" x2="920" y2="672" stroke="rgba(255,255,255,0.28)" stroke-width="6" stroke-linecap="round"/>
             <line x1="630" y1="704" x2="810" y2="704" stroke="rgba(255,255,255,0.18)" stroke-width="6" stroke-linecap="round"/>
             <rect x="748" y="810" width="64" height="54" fill="#27272A"/>
             <rect x="690" y="860" width="180" height="14" rx="7" fill="#52525B"/>`,
            2560,
            1440
          ),
          textLayer('태그', 'DESK TOUR  ·  KEYBOARD  ·  WORKSPACE', 1060, 584, 940, 38, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 22,
            color: '#FBBF24',
            letterSpacing: 4,
          }),
          textLayer('채널명', '아늑한 데스크 랩', 1056, 636, 960, 118, {
            ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'),
            fontSize: 92,
            color: '#FFFBEB',
          }),
          textLayer('설명', '커스텀 키보드 · 조명 인테리어 · 생산성 기어 추천', 1060, 772, 940, 48, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#D6C7B8',
          }),
          rectLayer('하단 앰버 바', 1060, 840, 260, 5, '#F59E0B', 3),
        ]
      ),
  },
  {
    id: 'tech-mobile-review',
    category: '테크 · IT',
    name: '스마트폰 · 글래스 스펙 카드',
    description: '바이올렛 블루 배경 + 듀얼 스마트폰 실루엣 SVG',
    create: () =>
      makeDoc(
        '모바일 디바이스 리뷰',
        { mode: 'gradient', color1: '#0F102B', color2: '#231942', gradientAngle: 135 },
        [
          svgLayer(
            '스마트폰 목업 SVG',
            1540,
            515,
            460,
            410,
            `<rect x="170" y="20" width="210" height="360" rx="34" fill="#1E1B4B" stroke="#818CF8" stroke-width="5"/>
             <rect x="190" y="42" width="170" height="316" rx="22" fill="#312E81"/>
             <circle cx="242" cy="88" r="22" fill="#0F172A" stroke="#60A5FA" stroke-width="3"/>
             <circle cx="242" cy="144" r="22" fill="#0F172A" stroke="#60A5FA" stroke-width="3"/>
             <rect x="40" y="64" width="190" height="320" rx="30" fill="rgba(15,23,42,0.9)" stroke="#38BDF8" stroke-width="5"/>
             <rect x="98" y="84" width="74" height="16" rx="8" fill="#020617"/>
             <circle cx="135" cy="224" r="46" fill="rgba(56,189,248,0.22)" stroke="#38BDF8" stroke-width="3"/>`,
            460,
            410
          ),
          textLayer('배지', 'SMARTPHONE  ·  TABLET  ·  WEARABLE', 560, 582, 920, 38, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 22,
            color: '#38BDF8',
            letterSpacing: 4,
          }),
          textLayer('채널명', '모바일 인사이드', 556, 634, 960, 118, {
            ...f('AM_BookkGothic_Bold', '부크크 고딕 B'),
            fontSize: 96,
            color: '#FFFFFF',
          }),
          textLayer('설명', '카메라 블라인드 테스트 · 배터리 실사용 비교 리뷰', 560, 770, 920, 48, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#C7D2FE',
          }),
          textLayer('일정', 'NEW REVIEW · 매주 금 PM 6:00', 560, 834, 420, 44, {
            ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'),
            fontSize: 22,
            color: '#FFFFFF',
            align: 'center',
            boxEnabled: true,
            boxColor: '#4F46E5',
            boxPaddingX: 20,
            boxPaddingY: 8,
            boxRadius: 8,
          }),
        ]
      ),
  },

  // === 게임 · 라이브 (+4) ===
  {
    id: 'game-cyberpunk-glitch',
    category: '게임 · 라이브',
    name: '사이버펑크 · 글리치 네온',
    description: '애시드 옐로우 + 마젠타/시안 글리치 바, 강렬한 사선 프레임',
    create: () =>
      makeDoc(
        '사이버펑크 글리치',
        { mode: 'solid', color1: '#0A0A0E', color2: '#0A0A0E', gradientAngle: 90 },
        [
          svgLayer(
            '글리치 스트라이프',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<polygon points="0,510 2560,510 2560,528 0,528" fill="#FACC15"/>
             <polygon points="0,912 2560,912 2560,930 0,930" fill="#EC4899"/>
             <rect x="520" y="554" width="220" height="12" fill="#22D3EE"/>
             <rect x="1780" y="874" width="260" height="12" fill="#FACC15"/>
             <polygon points="1840,540 2020,540 1940,896 1760,896" fill="rgba(250,204,21,0.14)"/>`,
            2560,
            1440
          ),
          textLayer('상단 코드', 'SYS.ONLINE // CYBER STREAMING', 560, 586, 980, 36, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 24,
            color: '#22D3EE',
            letterSpacing: 4,
          }),
          textLayer('채널명', 'NEON OVERDRIVE', 556, 636, 1360, 128, {
            ...f('AM_Jalnan', '여기어때 잘난체'),
            fontSize: 108,
            color: '#FACC15',
            strokeEnabled: true,
            strokeColor: '#EC4899',
            strokeWidth: 5,
            shadowEnabled: true,
            shadowColor: 'rgba(34,211,238,0.8)',
            shadowBlur: 18,
          }),
          textLayer('설명', '신작 AAA 게임 · 풀스토리 공략 · 매일 밤 10시 생방송', 560, 786, 1280, 48, {
            ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'),
            fontSize: 30,
            color: '#F8FAFC',
          }),
        ]
      ),
  },
  {
    id: 'game-rpg-fantasy',
    category: '게임 · 라이브',
    name: '판타지 RPG · 길드 문장',
    description: '로열 네이비 + 골드 방패/검 문장 SVG, 조선100년체 웅장함',
    create: () =>
      makeDoc(
        '판타지 RPG 길드',
        { mode: 'gradient', color1: '#0D1326', color2: '#1F2948', gradientAngle: 180 },
        [
          svgLayer(
            '길드 엠블럼 & 장식선',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<rect x="540" y="534" width="1480" height="372" fill="none" stroke="rgba(234,179,8,0.45)" stroke-width="3"/>
             <rect x="554" y="548" width="1452" height="344" fill="none" stroke="rgba(234,179,8,0.22)" stroke-width="1.5"/>
             <path d="M680,585 L770,585 L770,690 C770,750 725,795 725,795 C725,795 680,750 680,690 Z" fill="rgba(234,179,8,0.16)" stroke="#FACC15" stroke-width="5"/>
             <line x1="725" y1="605" x2="725" y2="765" stroke="#FDE047" stroke-width="5"/>
             <line x1="696" y1="652" x2="754" y2="652" stroke="#FDE047" stroke-width="5"/>`,
            2560,
            1440
          ),
          textLayer('길드 라벨', 'MMORPG  ·  RAID GUIDE  ·  LORE', 840, 594, 1100, 38, {
            ...f('AM_MaruBuri_Bold', '마루부리 Bold'),
            fontSize: 24,
            color: '#FACC15',
            letterSpacing: 5,
          }),
          textLayer('채널명', '황금 방패 연대기', 836, 646, 1140, 126, {
            ...f('AM_ChosunCentennial', '조선100년체'),
            fontSize: 100,
            color: '#FEFCE8',
            shadowEnabled: true,
          }),
          textLayer('설명', '보스 공략 · 직업 티어 분석 · 스토리 세계관 총정리', 840, 788, 1100, 44, {
            ...f('AM_MaruBuri_Regular', '마루부리 Regular'),
            fontSize: 28,
            color: '#CBD5E1',
          }),
        ]
      ),
  },
  {
    id: 'game-vtuber-pop',
    category: '게임 · 라이브',
    name: '버튜버 · 파스텔 홀로 스테이지',
    description: '라벤더/핑크 홀로그램 배경 + 반짝이 별 + 방송 알림 칩',
    create: () =>
      makeDoc(
        '버튜버 파스텔 스테이지',
        { mode: 'gradient', color1: '#FCE7F3', color2: '#DDD6FE', gradientAngle: 120 },
        [
          svgLayer(
            '반짝이 별 & 하트 배경',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<circle cx="620" cy="600" r="140" fill="rgba(244,114,182,0.18)"/>
             <circle cx="1940" cy="820" r="160" fill="rgba(167,139,250,0.22)"/>
             <path d="M620 555l12 32 32 12-32 12-12 32-12-32-32-12 32-12Z" fill="#EC4899"/>
             <path d="M1920 570l10 26 26 10-26 10-10 26-10-26-26-10 26-10Z" fill="#8B5CF6"/>`,
            2560,
            1440
          ),
          rectLayer('화이트 팝 카드', 650, 558, 1260, 324, 'rgba(255,255,255,0.9)', 36, '#EC4899', 6),
          textLayer('라이브 배지', '★ VIRTUAL LIVE & TALK ★', 720, 586, 1120, 38, {
            ...f('AM_Jalnan', '여기어때 잘난체'),
            fontSize: 24,
            color: '#DB2777',
            align: 'center',
            letterSpacing: 4,
          }),
          textLayer('채널명', '별빛 루나 채널', 700, 636, 1160, 124, {
            ...f('AM_BMKkubulimTTF', '배민 꾸불림체'),
            fontSize: 98,
            color: '#6D28D9',
            align: 'center',
            strokeEnabled: true,
            strokeColor: '#FFFFFF',
            strokeWidth: 6,
          }),
          textLayer('일정', '노래 · 종합게임 · 저스트채팅  매주 화·목·토 20:00', 700, 782, 1160, 48, {
            ...f('AM_Cafe24DongdongLight', '카페24 동동'),
            fontSize: 32,
            color: '#4C1D95',
            align: 'center',
          }),
        ]
      ),
  },
  {
    id: 'game-speedrun-timer',
    category: '게임 · 라이브',
    name: '스피드런 · 라이브 스플릿',
    description: '다크 카본 + 우측 랩타임 스플릿 카드, 네온 에메랄드 강조',
    create: () =>
      makeDoc(
        '스피드런 스플릿',
        { mode: 'solid', color1: '#0C0F12', color2: '#0C0F12', gradientAngle: 90 },
        [
          rectLayer('좌측 에메랄드 바', 540, 560, 14, 320, '#10B981', 7),
          textLayer('태그', 'ANY% WORLD RECORD ATTEMPTS', 584, 574, 860, 38, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 22,
            color: '#10B981',
            letterSpacing: 4,
          }),
          textLayer('채널명', 'ZERO SECOND', 580, 628, 880, 122, {
            ...f('AM_JalnanGothicTTF', '여기어때 잘난체 고딕'),
            fontSize: 96,
            color: '#FFFFFF',
          }),
          textLayer('설명', '초고속 클리어 · 글리치 해설 · 타임어택 생방송', 584, 772, 860, 46, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#94A3B8',
          }),
          rectLayer('스플릿 타이머 카드', 1480, 560, 520, 320, '#14191F', 20, '#10B981', 3),
          textLayer('타이머 숫자', '00:14:28.42', 1510, 608, 460, 86, {
            ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'),
            fontSize: 56,
            color: '#34D399',
            align: 'center',
          }),
          rectLayer('타이머 구분선', 1520, 712, 440, 2, 'rgba(52,211,153,0.35)', 1),
          textLayer('스플릿 정보', 'BEST SPLIT   -01.84s\nLIVE EVERY NIGHT 22:00', 1510, 738, 460, 96, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 26,
            color: '#E2E8F0',
            align: 'center',
            lineHeight: 1.5,
          }),
        ]
      ),
  },

  // === 음악 · 오디오 (+4) ===
  {
    id: 'music-synth-wave',
    category: '음악 · 오디오',
    name: '신스웨이브 · 선셋 드라이브',
    description: '80년대 네온 스트라이프 태양 + 마젠타 지평선 그리드',
    create: () =>
      makeDoc(
        '신스웨이브 선셋',
        { mode: 'gradient', color1: '#16082E', color2: '#4C1D95', gradientAngle: 180 },
        [
          svgLayer(
            '신스웨이브 태양 & 지평선',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<defs>
               <linearGradient id="sun" x1="0%" y1="0%" x2="0%" y2="100%">
                 <stop offset="0%" stop-color="#FDE047"/>
                 <stop offset="50%" stop-color="#FB7185"/>
                 <stop offset="100%" stop-color="#C026D3"/>
               </linearGradient>
             </defs>
             <circle cx="1280" cy="690" r="195" fill="url(#sun)" opacity="0.9"/>
             <g fill="#2E1065">
               <rect x="1060" y="715" width="440" height="10"/>
               <rect x="1060" y="745" width="440" height="14"/>
               <rect x="1060" y="782" width="440" height="18"/>
               <rect x="1060" y="824" width="440" height="24"/>
             </g>
             <line x1="0" y1="860" x2="2560" y2="860" stroke="#22D3EE" stroke-width="4"/>`,
            2560,
            1440
          ),
          textLayer('태그', 'RETROWAVE  ·  NIGHT DRIVE  ·  SYNTH', 640, 578, 1280, 36, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 24,
            color: '#22D3EE',
            letterSpacing: 7,
            align: 'center',
          }),
          textLayer('채널명', 'NEON HORIZON', 600, 634, 1360, 128, {
            ...f('AM_Jalnan', '여기어때 잘난체'),
            fontSize: 108,
            color: '#FFFFFF',
            align: 'center',
            strokeEnabled: true,
            strokeColor: '#EC4899',
            strokeWidth: 6,
            shadowEnabled: true,
            shadowColor: 'rgba(236,72,153,0.8)',
            shadowBlur: 24,
          }),
          textLayer('설명', '야간 드라이브 & 작업용 레트로 신스웨이브 믹스', 640, 786, 1280, 44, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#F5D0FE',
            align: 'center',
          }),
        ]
      ),
  },
  {
    id: 'music-studio-daw',
    category: '음악 · 오디오',
    name: '프로듀서 · DAW 미디 스튜디오',
    description: '다크 스튜디오 + MIDI 피아노롤 & 오디오 트랙 그래픽',
    create: () =>
      makeDoc(
        '프로듀서 DAW 스튜디오',
        { mode: 'solid', color1: '#111318', color2: '#111318', gradientAngle: 90 },
        [
          svgLayer(
            'DAW 타임라인 & MIDI 노트',
            0,
            515,
            CANVAS_WIDTH,
            410,
            `<g stroke="rgba(255,255,255,0.08)" stroke-width="1">
               ${Array.from({ length: 16 }, (_, i) => `<line x1="${i * 160}" y1="0" x2="${i * 160}" y2="410"/>`).join('')}
               ${[80, 160, 240, 320].map((y) => `<line x1="0" y1="${y}" x2="2560" y2="${y}"/>`).join('')}
             </g>
             <rect x="1500" y="94" width="180" height="44" rx="8" fill="#F97316" opacity="0.85"/>
             <rect x="1710" y="94" width="240" height="44" rx="8" fill="#F97316" opacity="0.6"/>
             <rect x="1560" y="174" width="290" height="44" rx="8" fill="#14B8A6" opacity="0.85"/>
             <rect x="1480" y="254" width="210" height="44" rx="8" fill="#8B5CF6" opacity="0.85"/>
             <rect x="1720" y="254" width="260" height="44" rx="8" fill="#8B5CF6" opacity="0.65"/>
             <line x1="1640" y1="0" x2="1640" y2="410" stroke="#EF4444" stroke-width="3"/>`,
            2560,
            410
          ),
          textLayer('BPM', '128 BPM  ·  4/4  ·  BEATMAKING', 560, 582, 860, 36, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 22,
            color: '#F97316',
            letterSpacing: 4,
          }),
          textLayer('채널명', 'SOUND CRAFT', 556, 634, 920, 118, {
            ...f('AM_BookkGothic_Bold', '부크크 고딕 B'),
            fontSize: 96,
            color: '#FFFFFF',
          }),
          textLayer('설명', '작곡 · 믹싱 마스터링 · 가상악기 리뷰 강좌', 560, 772, 880, 48, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#CBD5E1',
          }),
        ]
      ),
  },
  {
    id: 'music-jazz-lounge',
    category: '음악 · 오디오',
    name: '재즈 라운지 · 아르데코 골드',
    description: '딥 에메랄드 + 아르데코 골드 기하학 아치, 마루부리 세리프',
    create: () =>
      makeDoc(
        '재즈 라운지 아르데코',
        { mode: 'gradient', color1: '#071F1B', color2: '#123830', gradientAngle: 160 },
        [
          svgLayer(
            '아르데코 골드 아치',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<rect x="580" y="540" width="1400" height="360" fill="none" stroke="#D4AF37" stroke-width="3"/>
             <rect x="596" y="556" width="1368" height="328" fill="none" stroke="rgba(212,175,55,0.45)" stroke-width="1.5"/>
             <path d="M580,620 L660,540 M1980,620 L1900,540 M580,820 L660,900 M1980,820 L1900,900" stroke="#D4AF37" stroke-width="3"/>`,
            2560,
            1440
          ),
          textLayer('부제', 'MIDNIGHT JAZZ  ·  CAFE AMBIENCE', 660, 588, 1240, 38, {
            ...f('AM_MaruBuri_Light', '마루부리 Light'),
            fontSize: 24,
            color: '#EAB308',
            letterSpacing: 7,
            align: 'center',
          }),
          textLayer('채널명', '벨벳 재즈 바', 660, 646, 1240, 118, {
            ...f('AM_MaruBuri_Bold', '마루부리 Bold'),
            fontSize: 96,
            color: '#FEFCE8',
            align: 'center',
            letterSpacing: 6,
          }),
          textLayer('설명', '비 오는 밤, 와인 한 잔과 어울리는 스무스 재즈 플레이리스트', 660, 786, 1240, 44, {
            ...f('AM_GowunBatang_Regular', '고운바탕'),
            fontSize: 26,
            color: '#D1FAE5',
            align: 'center',
          }),
        ]
      ),
  },
  {
    id: 'music-kpop-stage',
    category: '음악 · 오디오',
    name: 'K-POP · 홀로그램 쇼케이스',
    description: '프리즘 빛줄기 + 실버/마젠타 콘서트 배너',
    create: () =>
      makeDoc(
        'K-POP 쇼케이스',
        { mode: 'gradient', color1: '#150B2E', color2: '#3B0764', gradientAngle: 135 },
        [
          svgLayer(
            '프리즘 빔 그래픽',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<polygon points="500,0 780,0 1380,1440 1100,1440" fill="rgba(232,121,249,0.12)"/>
             <polygon points="1680,0 1980,0 1420,1440 1120,1440" fill="rgba(56,189,248,0.12)"/>
             <polygon points="1280,520 1310,550 1280,580 1250,550" fill="#F472B6"/>`,
            2560,
            1440
          ),
          textLayer('채널명', 'STAGE ON AIR', 620, 608, 1320, 128, {
            ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'),
            fontSize: 112,
            color: '#FFFFFF',
            useGradient: true,
            gradientColorEnd: '#F472B6',
            gradientAngle: 90,
            align: 'center',
            letterSpacing: 8,
            shadowEnabled: true,
          }),
          rectLayer('네온 얇은 선', 980, 756, 600, 4, '#38BDF8', 2),
          textLayer('설명', 'K-POP 댄스 커버 · 보컬 리액션 · 무대 직캠 아카이브', 640, 786, 1280, 46, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#F5D0FE',
            align: 'center',
          }),
        ]
      ),
  },

  // === 자동차 · 취미 (+4) ===
  {
    id: 'auto-jdm-drift',
    category: '자동차 · 취미',
    name: 'JDM · 스트리트 드리프트',
    description: '카본 블랙 + 크림슨 레이싱 스트라이프 + RPM 레드존',
    create: () =>
      makeDoc(
        'JDM 드리프트',
        { mode: 'solid', color1: '#0B0B0D', color2: '#0B0B0D', gradientAngle: 90 },
        [
          svgLayer(
            '카본 사선 & 레드존',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<polygon points="1680,0 1820,0 1540,1440 1400,1440" fill="#DC2626"/>
             <polygon points="1848,0 1890,0 1610,1440 1568,1440" fill="#FFFFFF" opacity="0.85"/>
             <rect x="540" y="838" width="900" height="10" rx="5" fill="#27272A"/>
             <rect x="540" y="838" width="620" height="10" rx="5" fill="#FFFFFF"/>
             <rect x="1160" y="838" width="280" height="10" rx="5" fill="#DC2626"/>`,
            2560,
            1440
          ),
          textLayer('라벨', 'TURBO  ·  DRIFT  ·  TUNING CULTURE', 540, 578, 920, 38, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 24,
            color: '#EF4444',
            letterSpacing: 5,
          }),
          textLayer('채널명', 'APEX RUNNERS', 536, 632, 980, 126, {
            ...f('AM_Shilla_Culture_B_', '신라 문화체B'),
            fontSize: 104,
            color: '#FFFFFF',
            italic: true,
          }),
          textLayer('설명', '서킷 주행 · 튜닝카 리뷰 · 새벽 와인딩 브이로그', 540, 774, 920, 44, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#D4D4D8',
          }),
        ]
      ),
  },
  {
    id: 'auto-camping-van',
    category: '자동차 · 취미',
    name: '차박 · 오버랜딩 노마드',
    description: '사막 노을 그라데이션 + 캠핑카/나침반 그래픽, 배민 을지로체',
    create: () =>
      makeDoc(
        '차박 오버랜딩',
        { mode: 'gradient', color1: '#2D1A12', color2: '#7C3A1E', gradientAngle: 165 },
        [
          svgLayer(
            '나침반 & 산 능선',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<circle cx="1820" cy="720" r="145" fill="none" stroke="rgba(253,230,138,0.45)" stroke-width="3"/>
             <circle cx="1820" cy="720" r="118" fill="none" stroke="rgba(253,230,138,0.22)" stroke-width="2" stroke-dasharray="6 6"/>
             <polygon points="1820,605 1844,720 1820,740 1796,720" fill="#FBBF24"/>
             <polygon points="1820,835 1844,720 1820,700 1796,720" fill="rgba(255,255,255,0.45)"/>
             <text x="1820" y="564" text-anchor="middle" fill="#FDE68A" font-size="24" font-weight="800" font-family="sans-serif">N</text>`,
            2560,
            1440
          ),
          textLayer('배지', 'VANLIFE  ·  OVERLANDING  ·  4X4', 560, 582, 920, 38, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 24,
            color: '#FDE68A',
            letterSpacing: 4,
          }),
          textLayer('채널명', '길 위의 차박 일기', 556, 636, 1020, 120, {
            ...f('AM_BMEULJIROTTF', '배민 을지로체'),
            fontSize: 98,
            color: '#FFFBEB',
            shadowEnabled: true,
          }),
          textLayer('설명', 'SUV 차박 세팅 · 전국 노지 스팟 · 아웃도어 기어', 560, 778, 960, 46, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#FED7AA',
          }),
        ]
      ),
  },
  {
    id: 'auto-camera-gear',
    category: '자동차 · 취미',
    name: '카메라 · 렌즈 기어 리뷰',
    description: '매트 그라파이트 + 조리개 링 SVG + 노출 눈금 바',
    create: () =>
      makeDoc(
        '카메라 기어 리뷰',
        { mode: 'solid', color1: '#141518', color2: '#141518', gradientAngle: 90 },
        [
          svgLayer(
            '카메라 렌즈 조리개 그래픽',
            560,
            545,
            350,
            350,
            `<circle cx="175" cy="175" r="160" fill="#1E2025" stroke="#52525B" stroke-width="6"/>
             <circle cx="175" cy="175" r="126" fill="#09090B" stroke="#EAB308" stroke-width="3" stroke-dasharray="18 8"/>
             <circle cx="175" cy="175" r="78" fill="#18181B" stroke="#A1A1AA" stroke-width="2"/>
             <circle cx="148" cy="146" r="18" fill="rgba(56,189,248,0.45)"/>
             <circle cx="204" cy="202" r="10" fill="rgba(234,179,8,0.4)"/>`,
            350,
            350
          ),
          textLayer('노출값', 'F/1.4   ·   1/1000S   ·   ISO 100   ·   RAW', 970, 586, 1020, 36, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 22,
            color: '#EAB308',
            letterSpacing: 4,
          }),
          textLayer('채널명', '셔터 스튜디오', 966, 638, 1020, 118, {
            ...f('AM_BookkGothic_Bold', '부크크 고딕 B'),
            fontSize: 96,
            color: '#FFFFFF',
          }),
          textLayer('설명', '미러리스 바디 · 단렌즈 비교 · 실전 촬영 테크닉', 970, 774, 1000, 46, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#A1A1AA',
          }),
        ]
      ),
  },
  {
    id: 'auto-watch-collect',
    category: '자동차 · 취미',
    name: '하이엔드 시계 · 컬렉터',
    description: '브리티시 레이싱 그린 + 골드 베젤 다이얼, 부크크 명조 B',
    create: () =>
      makeDoc(
        '워치 컬렉터',
        { mode: 'gradient', color1: '#0A2218', color2: '#133A2A', gradientAngle: 145 },
        [
          svgLayer(
            '시계 다이얼 베젤',
            1620,
            540,
            360,
            360,
            `<circle cx="180" cy="180" r="165" fill="none" stroke="#D4AF37" stroke-width="6"/>
             <circle cx="180" cy="180" r="144" fill="rgba(10,34,24,0.65)" stroke="rgba(212,175,55,0.45)" stroke-width="2"/>
             ${Array.from({ length: 12 }, (_, i) => {
               const a = (i * 30 * Math.PI) / 180;
               const x1 = 180 + Math.cos(a) * 116;
               const y1 = 180 + Math.sin(a) * 116;
               const x2 = 180 + Math.cos(a) * 136;
               const y2 = 180 + Math.sin(a) * 136;
               return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#D4AF37" stroke-width="${i % 3 === 0 ? 5 : 2}"/>`;
             }).join('')}
             <line x1="180" y1="180" x2="128" y2="126" stroke="#FAF3E0" stroke-width="6" stroke-linecap="round"/>
             <line x1="180" y1="180" x2="254" y2="132" stroke="#D4AF37" stroke-width="4" stroke-linecap="round"/>
             <circle cx="180" cy="180" r="10" fill="#D4AF37"/>`,
            360,
            360
          ),
          textLayer('키커', 'HOROLOGY  ·  MECHANICAL WATCHES', 560, 588, 980, 36, {
            ...f('AM_MaruBuri_Light', '마루부리 Light'),
            fontSize: 22,
            color: '#D4AF37',
            letterSpacing: 6,
          }),
          textLayer('채널명', '시간의 미학', 556, 642, 1020, 118, {
            ...f('AM_BookkMyungjo_Bold', '부크크 명조 B'),
            fontSize: 96,
            color: '#FAF3E0',
          }),
          rectLayer('골드 라인', 560, 774, 300, 2, '#D4AF37', 1),
          textLayer('설명', '기계식 시계 리뷰 · 빈티지 컬렉션 · 오버홀 이야기', 560, 796, 980, 44, {
            ...f('AM_MaruBuri_Regular', '마루부리 Regular'),
            fontSize: 26,
            color: '#D1FAE5',
          }),
        ]
      ),
  },
];
