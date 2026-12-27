import { CANVAS_HEIGHT, CANVAS_WIDTH } from '../../types/editor';
import type { StarterTemplate } from '../starterTemplates';
import { circleLayer, f, makeDoc, rectLayer, svgLayer, textLayer } from './helpers';

// +12 templates: 비즈니스·뉴스 (+4), 운동·피트니스 (+4), 엔터·예능 (+4)
export const BIZ_FIT_ENT_PLUS_TEMPLATES: StarterTemplate[] = [
  // === 비즈니스 · 뉴스 (+4) ===
  {
    id: 'biz-global-news',
    category: '비즈니스 · 뉴스',
    name: '글로벌 뉴스 · 브레이킹 데스크',
    description: '브로드캐스트 딥블루 + 지구본 그리드 + 레드 LIVE 배지',
    create: () =>
      makeDoc(
        '글로벌 뉴스 데스크',
        { mode: 'gradient', color1: '#07142B', color2: '#102A54', gradientAngle: 120 },
        [
          svgLayer(
            '지구본 위경선 그래픽',
            1540,
            460,
            520,
            520,
            `<circle cx="260" cy="260" r="210" fill="none" stroke="rgba(56,189,248,0.28)" stroke-width="3"/>
             <ellipse cx="260" cy="260" rx="115" ry="210" fill="none" stroke="rgba(56,189,248,0.22)" stroke-width="2"/>
             <ellipse cx="260" cy="260" rx="210" ry="85" fill="none" stroke="rgba(56,189,248,0.22)" stroke-width="2"/>
             <line x1="50" y1="260" x2="470" y2="260" stroke="rgba(56,189,248,0.22)" stroke-width="2"/>`,
            520,
            520
          ),
          textLayer('속보 배지', 'BREAKING NEWS', 560, 578, 280, 44, {
            ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'),
            fontSize: 22,
            color: '#FFFFFF',
            align: 'center',
            boxEnabled: true,
            boxColor: '#DC2626',
            boxPaddingX: 18,
            boxPaddingY: 8,
            boxRadius: 6,
          }),
          textLayer('채널명', '글로벌 데일리 뉴스', 556, 640, 1100, 118, {
            ...f('AM_BookkGothic_Bold', '부크크 고딕 B'),
            fontSize: 94,
            color: '#FFFFFF',
          }),
          textLayer('설명', '국제 정세 · IT 산업 · 핵심 이슈를 빠르고 정확하게', 560, 776, 1020, 46, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#BAE6FD',
          }),
        ]
      ),
  },
  {
    id: 'biz-realestate-arch',
    category: '비즈니스 · 뉴스',
    name: '부동산 · 건축 프리미엄',
    description: '모던 콘크리트 & 브론즈 골드 + 빌딩 와이어프레임 SVG',
    create: () =>
      makeDoc(
        '부동산 건축 인사이트',
        { mode: 'gradient', color1: '#1C1B1A', color2: '#2E2B27', gradientAngle: 135 },
        [
          svgLayer(
            '건축 와이어프레임',
            1560,
            520,
            440,
            390,
            `<rect x="60" y="110" width="130" height="260" fill="none" stroke="#C8A26A" stroke-width="3"/>
             <rect x="210" y="40" width="160" height="330" fill="rgba(200,162,106,0.12)" stroke="#C8A26A" stroke-width="4"/>
             <line x1="210" y1="100" x2="370" y2="100" stroke="rgba(200,162,106,0.45)" stroke-width="2"/>
             <line x1="210" y1="160" x2="370" y2="160" stroke="rgba(200,162,106,0.45)" stroke-width="2"/>
             <line x1="210" y1="220" x2="370" y2="220" stroke="rgba(200,162,106,0.45)" stroke-width="2"/>
             <line x1="210" y1="280" x2="370" y2="280" stroke="rgba(200,162,106,0.45)" stroke-width="2"/>`,
            440,
            390
          ),
          textLayer('키커', 'REAL ESTATE  ·  ARCHITECTURE  ·  INVEST', 560, 588, 960, 36, {
            ...f('AM_SUIT_Regular', '수트 (SUIT)'),
            fontSize: 22,
            color: '#C8A26A',
            letterSpacing: 5,
          }),
          textLayer('채널명', '공간과 자산의 가치', 556, 642, 980, 118, {
            ...f('AM_BookkMyungjo_Bold', '부크크 명조 B'),
            fontSize: 90,
            color: '#FAF8F5',
          }),
          rectLayer('브론즈 바', 560, 774, 340, 3, '#C8A26A', 2),
          textLayer('설명', '부동산 시장 분석 · 입지 리포트 · 건축 투어', 560, 798, 960, 44, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#D6D3D1',
          }),
        ]
      ),
  },
  {
    id: 'biz-finance-wealth',
    category: '비즈니스 · 뉴스',
    name: '재테크 · 자산관리 대시보드',
    description: '옵시디언 블랙 & 골드 + 3단 투자 키워드 필 카드',
    create: () =>
      makeDoc(
        '재테크 자산관리',
        { mode: 'solid', color1: '#0B0D11', color2: '#0B0D11', gradientAngle: 90 },
        [
          rectLayer('상단 골드 엣지', 560, 540, 1440, 4, '#EAB308', 2),
          textLayer('채널명', '스마트 자산관리 노트', 560, 580, 1440, 114, {
            ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'),
            fontSize: 90,
            color: '#FFFFFF',
            align: 'center',
          }),
          textLayer('부제', '직장인을 위한 ETF · 배당주 · 절세 전략 완벽 가이드', 560, 704, 1440, 44, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#CBD5E1',
            align: 'center',
          }),
          rectLayer('필 1', 640, 784, 380, 74, 'rgba(234,179,8,0.14)', 37, '#EAB308', 2),
          textLayer('필1 텍스트', 'ETF 포트폴리오', 660, 802, 340, 38, { ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'), fontSize: 26, color: '#FDE047', align: 'center' }),
          rectLayer('필 2', 1090, 784, 380, 74, 'rgba(234,179,8,0.14)', 37, '#EAB308', 2),
          textLayer('필2 텍스트', '배당 현금흐름', 1110, 802, 340, 38, { ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'), fontSize: 26, color: '#FDE047', align: 'center' }),
          rectLayer('필 3', 1540, 784, 380, 74, 'rgba(234,179,8,0.14)', 37, '#EAB308', 2),
          textLayer('필3 텍스트', '매주 일 PM 8:00', 1560, 802, 340, 38, { ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'), fontSize: 26, color: '#FDE047', align: 'center' }),
        ]
      ),
  },
  {
    id: 'biz-interview-talk',
    category: '비즈니스 · 뉴스',
    name: '리더 인터뷰 · 대담 스튜디오',
    description: '웜 차콜 스포트라이트 + 인용부호 포인트, 마루부리 Bold',
    create: () =>
      makeDoc(
        '리더 인터뷰 스튜디오',
        { mode: 'gradient', color1: '#141416', color2: '#292524', gradientAngle: 150 },
        [
          svgLayer(
            '스튜디오 스포트라이트',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<radialGradient id="sp" cx="50%" cy="40%" r="45%">
               <stop offset="0%" stop-color="rgba(251,191,36,0.18)"/>
               <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
             </radialGradient>
             <rect width="2560" height="1440" fill="url(#sp)"/>`,
            2560,
            1440
          ),
          textLayer('인용부호 좌', '“', 570, 540, 120, 140, { ...f('AM_BookkMyungjo_Bold', '부크크 명조 B'), fontSize: 160, color: '#F59E0B' }),
          textLayer('키커', 'EXECUTIVE INTERVIEW  ·  FOUNDERS TALK', 700, 588, 1160, 36, {
            ...f('AM_SUIT_Regular', '수트 (SUIT)'),
            fontSize: 22,
            color: '#FBBF24',
            align: 'center',
            letterSpacing: 5,
          }),
          textLayer('채널명', '거인의 질문들', 700, 646, 1160, 118, {
            ...f('AM_MaruBuri_Bold', '마루부리 Bold'),
            fontSize: 96,
            color: '#FFFFFF',
            align: 'center',
          }),
          textLayer('설명', '각 분야 최고 전문가와 창업가에게 직접 듣는 성공 철학', 700, 786, 1160, 44, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#D6D3D1',
            align: 'center',
          }),
        ]
      ),
  },

  // === 운동 · 피트니스 (+4) ===
  {
    id: 'fit-boxing-ring',
    category: '운동 · 피트니스',
    name: '복싱 · 격투기 파이트 클럽',
    description: '다크 스틸 + 크림슨 사선 띠 + 강렬한 잘난체 임팩트',
    create: () =>
      makeDoc(
        '복싱 파이트 클럽',
        { mode: 'solid', color1: '#0D0D0F', color2: '#0D0D0F', gradientAngle: 90 },
        [
          svgLayer(
            '사선 파이트 스트라이프',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<polygon points="0,508 2560,508 2560,526 0,526" fill="#DC2626"/>
             <polygon points="0,914 2560,914 2560,932 0,932" fill="#DC2626"/>
             <polygon points="1720,526 1960,526 1840,914 1600,914" fill="rgba(220,38,38,0.28)"/>`,
            2560,
            1440
          ),
          textLayer('태그', 'BOXING  ·  MMA  ·  CONDITIONING', 560, 582, 980, 38, {
            ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'),
            fontSize: 24,
            color: '#EF4444',
            letterSpacing: 5,
          }),
          textLayer('채널명', 'FIGHT CLUB LAB', 556, 634, 1280, 128, {
            ...f('AM_Jalnan', '여기어때 잘난체'),
            fontSize: 108,
            color: '#FFFFFF',
            italic: true,
            shadowEnabled: true,
          }),
          textLayer('설명', '복싱 기본기 · 샌드백 콤비네이션 · 실전 스파링 분석', 560, 782, 1140, 46, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#E4E4E7',
          }),
        ]
      ),
  },
  {
    id: 'fit-cycling-aero',
    category: '운동 · 피트니스',
    name: '사이클링 · 에어로 로드바이크',
    description: '일렉트릭 코발트 + 스피드 라인 & 고도 그래프 SVG',
    create: () =>
      makeDoc(
        '에어로 사이클링',
        { mode: 'gradient', color1: '#0A192F', color2: '#1D4ED8', gradientAngle: 120 },
        [
          svgLayer(
            '스피드 라인 & 업힐 고도',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<polyline points="540,860 900,820 1240,840 1560,720 1840,760 2020,640" fill="none" stroke="#38BDF8" stroke-width="5" opacity="0.7"/>
             <line x1="540" y1="560" x2="1120" y2="560" stroke="#FACC15" stroke-width="6"/>`,
            2560,
            1440
          ),
          textLayer('라벨', 'ROAD BIKE  ·  GRAND FONDO  ·  GEAR', 560, 588, 980, 38, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 24,
            color: '#FACC15',
            letterSpacing: 4,
          }),
          textLayer('채널명', 'AERO PELOTON', 556, 640, 1260, 122, {
            ...f('AM_Shilla_Culture_B_', '신라 문화체B'),
            fontSize: 104,
            color: '#FFFFFF',
            italic: true,
          }),
          textLayer('설명', '로드바이크 업힐 정복 · 자전거 정비 · 전국 라이딩 코스', 560, 778, 1080, 46, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#DBEAFE',
          }),
        ]
      ),
  },
  {
    id: 'fit-diet-mealprep',
    category: '운동 · 피트니스',
    name: '식단 관리 · 클린 매크로 랩',
    description: '에메랄드/화이트 분할 + 탄·단·지 도넛 차트 SVG',
    create: () =>
      makeDoc(
        '클린 식단 관리',
        { mode: 'solid', color1: '#FFFFFF', color2: '#FFFFFF', gradientAngle: 90 },
        [
          rectLayer('우측 에메랄드 영역', 1520, 0, 1040, CANVAS_HEIGHT, '#059669', 0),
          svgLayer(
            '탄단지 도넛 차트',
            1615,
            560,
            320,
            320,
            `<circle cx="160" cy="160" r="120" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="26"/>
             <circle cx="160" cy="160" r="120" fill="none" stroke="#FDE047" stroke-width="26" stroke-dasharray="320 440" transform="rotate(-90 160 160)"/>
             <circle cx="160" cy="160" r="120" fill="none" stroke="#38BDF8" stroke-width="26" stroke-dasharray="190 570" transform="rotate(65 160 160)"/>`,
            320,
            320
          ),
          textLayer('차트 중앙', '탄·단·지\n밸런스', 1665, 672, 220, 96, {
            ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'),
            fontSize: 34,
            color: '#FFFFFF',
            align: 'center',
            lineHeight: 1.35,
          }),
          textLayer('태그', 'CLEAN DIET  ·  MEAL PREP  ·  HEALTH', 560, 588, 900, 36, {
            ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'),
            fontSize: 22,
            color: '#059669',
            letterSpacing: 4,
          }),
          textLayer('채널명', '맛있는 다이어트 랩', 556, 642, 920, 118, {
            ...f('AM_BookkGothic_Bold', '부크크 고딕 B'),
            fontSize: 90,
            color: '#0F172A',
          }),
          textLayer('설명', '일주일 밀프렙 · 고단백 저칼로리 레시피 · 바디프로필', 560, 778, 900, 46, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#475569',
          }),
        ]
      ),
  },
  {
    id: 'fit-outdoor-hiking',
    category: '운동 · 피트니스',
    name: '등산 · 백패킹 등고선 맵',
    description: '알파인 딥그린 + 지형 등고선 SVG + 해발 고도 배지',
    create: () =>
      makeDoc(
        '등산 백패킹 맵',
        { mode: 'gradient', color1: '#14261C', color2: '#234030', gradientAngle: 150 },
        [
          svgLayer(
            '등고선 지형 패턴',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<g fill="none" stroke="rgba(167,243,208,0.16)" stroke-width="2">
               <ellipse cx="1820" cy="720" rx="460" ry="250"/>
               <ellipse cx="1820" cy="720" rx="340" ry="180"/>
               <ellipse cx="1820" cy="720" rx="220" ry="115"/>
               <ellipse cx="1820" cy="720" rx="110" ry="56"/>
             </g>`,
            2560,
            1440
          ),
          textLayer('고도 배지', '▲ ELEV 1,947M', 560, 578, 280, 44, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 22,
            color: '#14261C',
            align: 'center',
            boxEnabled: true,
            boxColor: '#86EFAC',
            boxPaddingX: 18,
            boxPaddingY: 8,
            boxRadius: 8,
          }),
          textLayer('채널명', '능선을 걷는 사람들', 556, 642, 1120, 120, {
            ...f('AM_BMEULJIROTTF', '배민 을지로체'),
            fontSize: 96,
            color: '#ECFDF5',
          }),
          textLayer('설명', '100대 명산 완등기 · 등산 장비 리뷰 · 사계절 백패킹', 560, 780, 1080, 46, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#A7F3D0',
          }),
        ]
      ),
  },

  // === 엔터 · 예능 (+4) ===
  {
    id: 'ent-retro-tv',
    category: '엔터 · 예능',
    name: '레트로 브라운관 · 예능 방송국',
    description: '컬러바 포인트 + 빈티지 CRT TV 프레임, 잘난체 고딕',
    create: () =>
      makeDoc(
        '레트로 예능 방송국',
        { mode: 'solid', color1: '#18181B', color2: '#18181B', gradientAngle: 90 },
        [
          svgLayer(
            'SMPTE 컬러바 배경 띠',
            0,
            508,
            CANVAS_WIDTH,
            424,
            `<rect x="0" y="0" width="366" height="424" fill="#E5E7EB" opacity="0.22"/>
             <rect x="366" y="0" width="366" height="424" fill="#FACC15" opacity="0.22"/>
             <rect x="732" y="0" width="366" height="424" fill="#22D3EE" opacity="0.22"/>
             <rect x="1098" y="0" width="366" height="424" fill="#22C55E" opacity="0.22"/>
             <rect x="1464" y="0" width="366" height="424" fill="#EC4899" opacity="0.22"/>
             <rect x="1830" y="0" width="366" height="424" fill="#EF4444" opacity="0.22"/>
             <rect x="2196" y="0" width="364" height="424" fill="#2563EB" opacity="0.22"/>`,
            2560,
            424
          ),
          rectLayer('CRT TV 프레임', 600, 548, 1360, 344, 'rgba(15,15,20,0.9)', 56, '#FACC15', 8),
          textLayer('채널 번호', 'CH. 99  ·  VARIETY SHOW', 660, 586, 1240, 36, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 24,
            color: '#22D3EE',
            align: 'center',
            letterSpacing: 5,
          }),
          textLayer('채널명', '예능 오락관 TV', 660, 638, 1240, 122, {
            ...f('AM_JalnanGothicTTF', '여기어때 잘난체 고딕'),
            fontSize: 98,
            color: '#FFFFFF',
            align: 'center',
          }),
          textLayer('설명', '몰래카메라 · 게임 버라이어티 · 매주 토요일 저녁 7시', 660, 782, 1240, 44, {
            ...f('AM_GmarketSansTTFMedium', 'G마켓 산스 M'),
            fontSize: 28,
            color: '#FDE047',
            align: 'center',
          }),
        ]
      ),
  },
  {
    id: 'ent-mystery-thriller',
    category: '엔터 · 예능',
    name: '미스터리 · 공포 실화 극장',
    description: '칠흑 블랙 & 블러드 레드 안개, 조선100년체 서스펜스',
    create: () =>
      makeDoc(
        '미스터리 실화 극장',
        { mode: 'gradient', color1: '#050506', color2: '#1F080A', gradientAngle: 180 },
        [
          svgLayer(
            '붉은 스포트라이트 안개',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<radialGradient id="fog" cx="50%" cy="50%" r="36%">
               <stop offset="0%" stop-color="rgba(185,28,28,0.34)"/>
               <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
             </radialGradient>
             <rect width="2560" height="1440" fill="url(#fog)"/>`,
            2560,
            1440
          ),
          textLayer('경고 라벨', 'UNSOLVED MYSTERY  ·  TRUE STORIES', 640, 586, 1280, 36, {
            ...f('AM_MaruBuri_Light', '마루부리 Light'),
            fontSize: 22,
            color: '#F87171',
            align: 'center',
            letterSpacing: 7,
          }),
          textLayer('채널명', '새벽 3시 미스터리', 640, 642, 1280, 126, {
            ...f('AM_ChosunCentennial', '조선100년체'),
            fontSize: 102,
            color: '#F8FAFC',
            align: 'center',
            shadowEnabled: true,
            shadowColor: 'rgba(220,38,38,0.85)',
            shadowBlur: 26,
          }),
          textLayer('설명', '미제 사건 · 세계 괴담 · 소름 돋는 실화 다큐멘터리', 640, 788, 1280, 44, {
            ...f('AM_MaruBuri_Regular', '마루부리 Regular'),
            fontSize: 28,
            color: '#FCA5A5',
            align: 'center',
          }),
        ]
      ),
  },
  {
    id: 'ent-webtoon-comic',
    category: '엔터 · 예능',
    name: '웹툰 · 만화 컷 말풍선',
    description: '코믹 하프톤 도트 + 집중선 + 볼드 말풍선 프레임',
    create: () =>
      makeDoc(
        '웹툰 만화 리뷰',
        { mode: 'solid', color1: '#2563EB', color2: '#2563EB', gradientAngle: 90 },
        [
          svgLayer(
            '만화 하프톤 & 말풍선',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<defs><pattern id="ht" width="32" height="32" patternUnits="userSpaceOnUse"><circle cx="16" cy="16" r="4" fill="rgba(255,255,255,0.16)"/></pattern></defs>
             <rect width="2560" height="1440" fill="url(#ht)"/>
             <rect x="615" y="565" width="1350" height="310" rx="34" fill="#111111"/>
             <rect x="600" y="550" width="1350" height="310" rx="34" fill="#FFFFFF" stroke="#111111" stroke-width="10"/>`,
            2560,
            1440
          ),
          textLayer('채널명', '만화책방 덕후 리뷰!', 640, 608, 1270, 124, {
            ...f('AM_CallifontSharpie_Bold', '날쌘돌이체B'),
            fontSize: 98,
            color: '#111111',
            align: 'center',
          }),
          textLayer('설명', '인기 웹툰 결말 해석 · 명작 애니 추천 · 신작 리뷰', 640, 754, 1270, 48, {
            ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'),
            fontSize: 30,
            color: '#EF4444',
            align: 'center',
          }),
        ]
      ),
  },
  {
    id: 'ent-award-show',
    category: '엔터 · 예능',
    name: '레드카펫 · 연예 매거진',
    description: '글래머러스 블랙 & 골드 스포트라이트, 부크크 명조 B',
    create: () =>
      makeDoc(
        '레드카펫 매거진',
        { mode: 'gradient', color1: '#0A0908', color2: '#261D12', gradientAngle: 165 },
        [
          svgLayer(
            '스포트라이트 & 골드 보케',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<polygon points="480,0 740,0 1280,1440 1020,1440" fill="rgba(250,204,21,0.08)"/>
             <polygon points="1820,0 2080,0 1540,1440 1280,1440" fill="rgba(250,204,21,0.08)"/>
             <circle cx="640" cy="610" r="18" fill="rgba(253,224,71,0.38)"/>
             <circle cx="1920" cy="810" r="24" fill="rgba(253,224,71,0.32)"/>
             <circle cx="1860" cy="590" r="12" fill="rgba(255,255,255,0.4)"/>`,
            2560,
            1440
          ),
          textLayer('상단', 'CELEBRITY  ·  DRAMA  ·  ENTERTAINMENT', 640, 586, 1280, 36, {
            ...f('AM_SUIT_Regular', '수트 (SUIT)'),
            fontSize: 22,
            color: '#FACC15',
            align: 'center',
            letterSpacing: 7,
          }),
          textLayer('채널명', 'STARLIGHT ISSUE', 600, 642, 1360, 124, {
            ...f('AM_BookkMyungjo_Bold', '부크크 명조 B'),
            fontSize: 102,
            color: '#FEF9C3',
            useGradient: true,
            gradientColorEnd: '#D97706',
            gradientAngle: 90,
            align: 'center',
            letterSpacing: 8,
          }),
          textLayer('설명', '화제의 드라마 비하인드 · 셀럽 인터뷰 · 연예계 트렌드', 640, 786, 1280, 44, {
            ...f('AM_MaruBuri_Regular', '마루부리 Regular'),
            fontSize: 28,
            color: '#E5E7EB',
            align: 'center',
          }),
        ]
      ),
  },
];
