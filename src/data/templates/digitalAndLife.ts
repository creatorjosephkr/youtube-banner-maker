import { CANVAS_HEIGHT, CANVAS_WIDTH } from '../../types/editor';
import type { StarterTemplate } from '../starterTemplates';
import { circleLayer, f, makeDoc, rectLayer, svgLayer, textLayer } from './helpers';

// +11 templates: 테크·IT (+2), 게임·라이브 (+3), 음악·오디오 (+3), 자동차·취미 (+3)
export const DIGITAL_AND_LIFE_TEMPLATES: StarterTemplate[] = [
  // === 테크 · IT (+2 -> total 4) ===
  {
    id: 'tech-blueprint',
    category: '테크 · IT',
    name: '하드웨어 설계도 (블루프린트)',
    description: '코발트 모눈 도면, 치수선 그래픽, 페이퍼로지 + 프리텐다드',
    create: () =>
      makeDoc(
        '하드웨어 설계도',
        { mode: 'solid', color1: '#0C2D57', color2: '#0C2D57', gradientAngle: 90 },
        [
          svgLayer(
            '도면 모눈 & 치수선',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<defs><pattern id="bp" width="60" height="60" patternUnits="userSpaceOnUse"><path d="M60 0H0V60" fill="none" stroke="rgba(186,230,253,0.16)" stroke-width="1"/></pattern></defs>
             <rect width="2560" height="1440" fill="url(#bp)"/>
             <rect x="540" y="540" width="1480" height="360" fill="none" stroke="#7DD3FC" stroke-width="3"/>
             <line x1="540" y1="518" x2="2020" y2="518" stroke="#BAE6FD" stroke-width="1.5" stroke-dasharray="6 4"/>
             <circle cx="540" cy="540" r="8" fill="#7DD3FC"/><circle cx="2020" cy="540" r="8" fill="#7DD3FC"/>
             <circle cx="540" cy="900" r="8" fill="#7DD3FC"/><circle cx="2020" cy="900" r="8" fill="#7DD3FC"/>`,
            2560,
            1440
          ),
          textLayer('도면 번호', 'SPEC NO. 2026-HW', 580, 566, 420, 34, { ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'), fontSize: 22, color: '#7DD3FC', letterSpacing: 3 }),
          textLayer('채널명', '메이커 공학 노트', 580, 616, 1100, 120, { ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'), fontSize: 96, color: '#FFFFFF' }),
          textLayer('부제', '3D 프린팅 · PCB 설계 · 전자기기 분해 리뷰', 584, 754, 1020, 48, { ...f('AM_PretendardVariable', '프리텐다드'), fontSize: 30, color: '#BAE6FD' }),
          rectLayer('우측 도장 박스', 1690, 740, 290, 120, 'rgba(125,211,252,0.12)', 8, '#7DD3FC', 2),
          textLayer('도장 텍스트', 'SCALE 1:1\n매주 토 PM 6', 1705, 760, 260, 82, { ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'), fontSize: 24, color: '#E0F2FE', align: 'center', lineHeight: 1.4 }),
        ]
      ),
  },
  {
    id: 'tech-ai-minimal',
    category: '테크 · IT',
    name: '화이트 테크 · 3D 오브',
    description: '깔끔한 라이트 실버 배경, 우측 글로우 구체, 부크크 고딕 B',
    create: () =>
      makeDoc(
        '화이트 테크 스튜디오',
        { mode: 'gradient', color1: '#F8FAFC', color2: '#E2E8F0', gradientAngle: 120 },
        [
          svgLayer(
            '우측 그라데이션 오브',
            1520,
            420,
            600,
            600,
            `<defs><radialGradient id="orb" cx="35%" cy="35%" r="65%"><stop offset="0%" stop-color="#60A5FA"/><stop offset="55%" stop-color="#6366F1"/><stop offset="100%" stop-color="#1E1B4B"/></radialGradient></defs>
             <circle cx="300" cy="300" r="240" fill="url(#orb)" opacity="0.95"/>
             <circle cx="300" cy="300" r="285" fill="none" stroke="rgba(99,102,241,0.3)" stroke-width="3" stroke-dasharray="10 10"/>`,
            600,
            600
          ),
          textLayer('배지', 'AI  ·  SOFTWARE  ·  PRODUCTIVITY', 575, 578, 860, 40, { ...f('AM_SUIT_Regular', '수트 (SUIT)'), fontSize: 24, color: '#4F46E5', letterSpacing: 4 }),
          textLayer('채널명', '스마트 워크 랩', 572, 628, 920, 118, { ...f('AM_BookkGothic_Bold', '부크크 고딕 B'), fontSize: 96, color: '#0F172A' }),
          textLayer('설명', '일과 창작을 빠르게 바꾸는 최신 소프트웨어 가이드', 576, 760, 900, 46, { ...f('AM_PretendardVariable', '프리텐다드'), fontSize: 30, color: '#475569' }),
          rectLayer('포인트 알약', 576, 822, 240, 44, '#0F172A', 22),
          textLayer('알약 문구', 'SUBSCRIBE →', 576, 829, 240, 32, { ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'), fontSize: 20, color: '#FFFFFF', align: 'center' }),
        ]
      ),
  },

  // === 게임 · 라이브 (+3 -> total 4) ===
  {
    id: 'game-retro-arcade',
    category: '게임 · 라이브',
    name: '레트로 아케이드 프레임',
    description: '픽셀 그리드, 코인/하트 UI 바, 잘난체 네온 옐로우',
    create: () =>
      makeDoc(
        '레트로 아케이드',
        { mode: 'gradient', color1: '#140826', color2: '#2D0B4E', gradientAngle: 180 },
        [
          svgLayer(
            '원근 그리드 바닥',
            0,
            780,
            CANVAS_WIDTH,
            660,
            `<g stroke="rgba(236,72,153,0.42)" stroke-width="2">
               ${Array.from({ length: 14 }, (_, i) => `<line x1="${i * 200}" y1="0" x2="${1280 + (i - 7) * 520}" y2="660"/>`).join('')}
               ${[40, 100, 180, 290, 430, 600].map((y) => `<line x1="0" y1="${y}" x2="2560" y2="${y}"/>`).join('')}
             </g>`,
            2560,
            660
          ),
          rectLayer('아케이드 외곽선', 580, 540, 1400, 320, 'rgba(10,5,20,0.72)', 18, '#FACC15', 6, true),
          textLayer('점수판', 'PLAYER 1  ·  HIGH SCORE 999,990', 620, 566, 1320, 36, { ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'), fontSize: 22, color: '#22D3EE', align: 'center', letterSpacing: 3 }),
          textLayer('채널명', 'INSERT COIN!', 620, 616, 1320, 126, { ...f('AM_Jalnan', '여기어때 잘난체'), fontSize: 108, color: '#FACC15', align: 'center', strokeEnabled: true, strokeColor: '#EC4899', strokeWidth: 6 }),
          textLayer('설명', '고전 명작 · 인디 게임 · 실시간 공략 방송', 620, 766, 1320, 44, { ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'), fontSize: 28, color: '#FDE68A', align: 'center' }),
        ]
      ),
  },
  {
    id: 'game-tactical-hud',
    category: '게임 · 라이브',
    name: '택티컬 FPS HUD 스타일',
    description: '크로스헤어 타겟팅 링, 코너 브래킷, 올리브/오렌지 강조',
    create: () =>
      makeDoc(
        '택티컬 HUD',
        { mode: 'gradient', color1: '#0E1211', color2: '#1C2420', gradientAngle: 120 },
        [
          svgLayer(
            '코너 브래킷 & 조준선',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<g stroke="#F97316" stroke-width="5" fill="none">
               <path d="M540,600 V540 H620"/><path d="M2020,600 V540 H1940"/>
               <path d="M540,840 V900 H620"/><path d="M2020,840 V900 H1940"/>
             </g>
             <circle cx="1820" cy="720" r="145" fill="none" stroke="rgba(249,115,22,0.55)" stroke-width="3"/>
             <circle cx="1820" cy="720" r="65" fill="none" stroke="rgba(255,255,255,0.4)" stroke-width="2" stroke-dasharray="8 6"/>
             <line x1="1645" y1="720" x2="1775" y2="720" stroke="#F97316" stroke-width="3"/>
             <line x1="1865" y1="720" x2="1995" y2="720" stroke="#F97316" stroke-width="3"/>
             <line x1="1820" y1="545" x2="1820" y2="675" stroke="#F97316" stroke-width="3"/>
             <line x1="1820" y1="765" x2="1820" y2="895" stroke="#F97316" stroke-width="3"/>`,
            2560,
            1440
          ),
          textLayer('상단 코드', 'SQUAD // LIVE CHANNEL', 595, 588, 920, 38, { ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'), fontSize: 24, color: '#F97316', letterSpacing: 4 }),
          textLayer('채널명', '제로 포인트', 590, 636, 980, 128, { ...f('AM_Shilla_Culture_B_', '신라 문화체B'), fontSize: 106, color: '#FFFFFF', shadowEnabled: true }),
          textLayer('일정', '배틀로얄 · 에임 클리닉 · 매주 수·금·일 21:00', 595, 782, 960, 44, { ...f('AM_GmarketSansTTFMedium', 'G마켓 산스 M'), fontSize: 28, color: '#D1D5DB' }),
        ]
      ),
  },
  {
    id: 'game-cozy-island',
    category: '게임 · 라이브',
    name: '힐링 인디 게임 다이어리',
    description: '민트/크림 라운드 카드, 별/구름 데코, 온글잎 의연체',
    create: () =>
      makeDoc(
        '힐링 게임 다이어리',
        { mode: 'gradient', color1: '#CCFBF1', color2: '#FEF3C7', gradientAngle: 135 },
        [
          rectLayer('민트 외곽 카드', 560, 540, 1440, 360, '#FFFFFF', 40, '#14B8A6', 8),
          svgLayer(
            '별 & 하트 데코',
            590,
            560,
            1380,
            320,
            `<circle cx="90" cy="80" r="24" fill="#FDE047"/>
             <circle cx="1290" cy="240" r="30" fill="#FDA4AF"/>
             <path d="M1260 65l8 22 22 8-22 8-8 22-8-22-22-8 22-8Z" fill="#2DD4BF"/>`,
            1380,
            320
          ),
          textLayer('채널명', '포근한 섬 생활기', 640, 608, 1280, 124, { ...f('AM_OwnglyphEuiyeon', '온글잎 의연체'), fontSize: 108, color: '#0F766E', align: 'center' }),
          textLayer('서브', '힐링 농장 · 시뮬레이션 · 수다 스트리밍 (토·일 14:00)', 640, 756, 1280, 50, { ...f('AM_Cafe24DongdongLight', '카페24 동동'), fontSize: 32, color: '#475569', align: 'center' }),
        ]
      ),
  },

  // === 음악 · 오디오 (+3 -> total 4) ===
  {
    id: 'music-acoustic-stage',
    category: '음악 · 오디오',
    name: '어쿠스틱 기타 · 웜 스테이지',
    description: '앰버 스포트라이트 배경, 세리프 중앙/우측 정렬, 마루부리',
    create: () =>
      makeDoc(
        '어쿠스틱 스테이지',
        { mode: 'gradient', color1: '#1C1410', color2: '#4A2B18', gradientAngle: 180 },
        [
          svgLayer(
            '스테이지 스포트라이트',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<polygon points="1040,0 1520,0 2180,1440 380,1440" fill="rgba(251,191,36,0.09)"/>
             <circle cx="1280" cy="720" r="210" fill="none" stroke="rgba(253,230,138,0.35)" stroke-width="2"/>
             <circle cx="1280" cy="720" r="180" fill="none" stroke="rgba(253,230,138,0.18)" stroke-width="2"/>`,
            2560,
            1440
          ),
          textLayer('라벨', 'LIVE ACOUSTIC  ·  COVER SONGS', 680, 588, 1200, 40, { ...f('AM_MaruBuri_Light', '마루부리 Light'), fontSize: 26, color: '#FCD34D', letterSpacing: 6, align: 'center' }),
          textLayer('채널명', '나무 소리 라이브', 640, 646, 1280, 118, { ...f('AM_MaruBuri_Bold', '마루부리 Bold'), fontSize: 94, color: '#FFFBEB', align: 'center' }),
          textLayer('설명', '밤에 듣기 좋은 기타 연주와 잔잔한 커버 곡', 680, 782, 1200, 44, { ...f('AM_GowunBatang_Regular', '고운바탕'), fontSize: 28, color: '#E7D8C9', align: 'center' }),
        ]
      ),
  },
  {
    id: 'music-cassette-lofi',
    category: '음악 · 오디오',
    name: '카세트 테이프 · 로파이 믹스',
    description: '좌측 SVG 카세트 테이프, 우측 믹스 제목, 카페24 단정해',
    create: () =>
      makeDoc(
        '카세트 로파이',
        { mode: 'gradient', color1: '#2B213A', color2: '#6B3E5E', gradientAngle: 120 },
        [
          svgLayer(
            '카세트 테이프 일러스트',
            560,
            565,
            450,
            310,
            `<rect x="10" y="10" width="430" height="290" rx="22" fill="#FDE68A" stroke="#1E1B2E" stroke-width="10"/>
             <rect x="44" y="42" width="362" height="168" rx="12" fill="#FFFFFF" stroke="#1E1B2E" stroke-width="6"/>
             <rect x="92" y="96" width="266" height="82" rx="41" fill="#1E1B2E"/>
             <circle cx="145" cy="137" r="28" fill="#FDE68A"/><circle cx="305" cy="137" r="28" fill="#FDE68A"/>
             <text x="225" y="76" text-anchor="middle" font-size="22" font-weight="800" fill="#1E1B2E" font-family="sans-serif">SIDE A · 90 MIN</text>
             <polygon points="105,300 345,300 320,242 130,242" fill="#D97706" opacity="0.8"/>`,
            450,
            310
          ),
          textLayer('상단 태그', 'STUDY  ·  CHILL  ·  CASSETTE TAPE', 1065, 594, 920, 40, { ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'), fontSize: 24, color: '#FDE68A', letterSpacing: 3 }),
          textLayer('채널명', '새벽 2시 카세트', 1060, 646, 940, 120, { ...f('AM_Cafe24Danjunghae', '카페24 단정해'), fontSize: 96, color: '#FFFFFF' }),
          textLayer('설명', '집중할 때 틀어두는 감성 로파이 믹스테이프', 1065, 782, 920, 46, { ...f('AM_SUIT_Regular', '수트 (SUIT)'), fontSize: 28, color: '#F3E8FF' }),
        ]
      ),
  },
  {
    id: 'music-classic-hall',
    category: '음악 · 오디오',
    name: '클래식 · 피아노 콘서트',
    description: '블랙/골드 오선지 그래픽, 조선신명조 품격 타이틀',
    create: () =>
      makeDoc(
        '클래식 콘서트홀',
        { mode: 'solid', color1: '#0D0D10', color2: '#0D0D10', gradientAngle: 90 },
        [
          svgLayer(
            '오선지 라인 데코',
            0,
            555,
            CANVAS_WIDTH,
            330,
            `<g stroke="rgba(212,175,55,0.28)" stroke-width="2">
               <line x1="0" y1="60" x2="2560" y2="60"/><line x1="0" y1="100" x2="2560" y2="100"/>
               <line x1="0" y1="140" x2="2560" y2="140"/><line x1="0" y1="180" x2="2560" y2="180"/>
               <line x1="0" y1="220" x2="2560" y2="220"/>
             </g>`,
            2560,
            330
          ),
          rectLayer('중앙 다크 매트', 760, 565, 1040, 310, 'rgba(13,13,16,0.92)', 4, '#D4AF37', 2),
          textLayer('부제', 'CLASSICAL PIANO & ARCHIVE', 800, 608, 960, 38, { ...f('AM_MaruBuri_Light', '마루부리 Light'), fontSize: 22, color: '#D4AF37', letterSpacing: 6, align: 'center' }),
          textLayer('채널명', '조용한 연주실', 800, 660, 960, 114, { ...f('AM_ChosunSm', '조선신명조'), fontSize: 92, color: '#FAF8F5', align: 'center', letterSpacing: 6 }),
          textLayer('설명', '쇼팽 · 드뷔시 · 힐링 피아노 선율 모음', 800, 792, 960, 42, { ...f('AM_MaruBuri_Regular', '마루부리 Regular'), fontSize: 26, color: '#D1C7B7', align: 'center' }),
        ]
      ),
  },

  // === 자동차 · 취미 (+3 -> total 4) ===
  {
    id: 'auto-ev-clean',
    category: '자동차 · 취미',
    name: '전기차 · 미래형 미니멀',
    description: '슬레이트 블루 + 충전 펄스 라인, G마켓 산스 B',
    create: () =>
      makeDoc(
        '전기차 모빌리티',
        { mode: 'gradient', color1: '#0A192F', color2: '#13315C', gradientAngle: 135 },
        [
          svgLayer(
            '배터리 충전 라인 그래픽',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<path d="M560 860 H1360 L1440 760 H1560 L1640 860 H2000" fill="none" stroke="#38BDF8" stroke-width="5" stroke-linejoin="round" opacity="0.8"/>
             <circle cx="1500" cy="760" r="14" fill="#38BDF8"/>`,
            2560,
            1440
          ),
          textLayer('라벨', 'EV  ·  HYBRID  ·  FUTURE MOBILITY', 560, 580, 1000, 38, { ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'), fontSize: 24, color: '#38BDF8', letterSpacing: 5 }),
          textLayer('채널명', 'VOLT GARAGE', 556, 628, 1280, 120, { ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'), fontSize: 102, color: '#FFFFFF', letterSpacing: 4 }),
          textLayer('설명', '전기차 실주행 전비 · 충전 인프라 · 장기 시승기', 560, 764, 1100, 44, { ...f('AM_PretendardVariable', '프리텐다드'), fontSize: 28, color: '#BAE6FD' }),
        ]
      ),
  },
  {
    id: 'auto-classic-garage',
    category: '자동차 · 취미',
    name: '클래식 개러지 · 엠블럼',
    description: '빈티지 가죽 브라운+크림 배지, 전주완판본 각체 B',
    create: () =>
      makeDoc(
        '클래식 개러지',
        { mode: 'gradient', color1: '#231C16', color2: '#3E2D20', gradientAngle: 160 },
        [
          rectLayer('중앙 엠블럼 카드', 640, 548, 1280, 344, 'rgba(20,16,12,0.55)', 16, '#D9A76A', 5),
          rectLayer('안쪽 엠블럼 선', 658, 566, 1244, 308, 'transparent', 10, 'rgba(217,167,106,0.45)', 2),
          textLayer('연도', 'EST. 2026  ·  RESTORATION & DRIVE', 690, 594, 1180, 36, { ...f('AM_BookkMyungjo_Bold', '부크크 명조 B'), fontSize: 22, color: '#D9A76A', letterSpacing: 5, align: 'center' }),
          textLayer('채널명', '빈티지 차고', 690, 646, 1180, 126, { ...f('AM_JeonjuWanpanbonGakB', '전주완판본 각체 B'), fontSize: 102, color: '#FAF0E0', align: 'center' }),
          textLayer('설명', '올드카 복원 · 셀프 정비 · 주말 와인딩 기록', 690, 792, 1180, 44, { ...f('AM_GowunBatang_Regular', '고운바탕'), fontSize: 28, color: '#E2C9A6', align: 'center' }),
        ]
      ),
  },
  {
    id: 'auto-hobby-craft',
    category: '자동차 · 취미',
    name: '프라모델 · 공방 워크벤치',
    description: '커팅매트 그린 모눈, 우측 원형 작업 사진 프레임, 배민 을지로체',
    create: () =>
      makeDoc(
        '공방 커팅매트',
        { mode: 'solid', color1: '#14532D', color2: '#14532D', gradientAngle: 90 },
        [
          svgLayer(
            '커팅매트 모눈',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<defs><pattern id="cm" width="50" height="50" patternUnits="userSpaceOnUse"><path d="M50 0H0V50" fill="none" stroke="rgba(220,252,231,0.22)" stroke-width="1"/></pattern></defs>
             <rect width="2560" height="1440" fill="url(#cm)"/>`,
            2560,
            1440
          ),
          circleLayer('작품 사진 원형', 1610, 540, 360, '#0F3D21', '#DCFCE7', 8, true),
          textLayer('원형 안내', '완성작\n사진 넣기', 1650, 670, 280, 100, { ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'), fontSize: 30, color: '#BBF7D0', align: 'center', lineHeight: 1.35 }),
          textLayer('상단', 'SCALE MODEL  ·  DIY WORKSHOP', 575, 588, 940, 38, { ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'), fontSize: 24, color: '#86EFAC', letterSpacing: 3 }),
          textLayer('채널명', '방구석 모형 공방', 570, 640, 980, 120, { ...f('AM_BMEULJIROTTF', '배민 을지로체'), fontSize: 96, color: '#FFFFFF', shadowEnabled: true }),
          textLayer('설명', '조립 · 에어브러시 도색 · 디오라마 제작기', 575, 778, 940, 44, { ...f('AM_PretendardVariable', '프리텐다드'), fontSize: 28, color: '#DCFCE7' }),
        ]
      ),
  },
];
