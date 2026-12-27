import { CANVAS_HEIGHT, CANVAS_WIDTH } from '../../types/editor';
import type { StarterTemplate } from '../starterTemplates';
import { circleLayer, f, makeDoc, rectLayer, svgLayer, textLayer } from './helpers';

// +12 templates: 요리·레시피 (+4), 교육·강의 (+4), 여행·사진 (+4)
export const FOOD_EDU_TRAVEL_PLUS_TEMPLATES: StarterTemplate[] = [
  // === 요리 · 레시피 (+4) ===
  {
    id: 'cooking-ramen-izakaya',
    category: '요리 · 레시피',
    name: '라멘 · 이자카야 노렌 간판',
    description: '인디고 노렌 커튼 + 붉은 초롱불 일러스트, 전주완판본 각체 B',
    create: () =>
      makeDoc(
        '이자카야 라멘 주방',
        { mode: 'gradient', color1: '#1A1614', color2: '#2D221C', gradientAngle: 180 },
        [
          svgLayer(
            '노렌 & 붉은 초롱불',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<rect x="520" y="510" width="350" height="72" rx="6" fill="#1E3A5F"/>
             <rect x="890" y="510" width="350" height="72" rx="6" fill="#1E3A5F"/>
             <rect x="1260" y="510" width="350" height="72" rx="6" fill="#1E3A5F"/>
             <rect x="1630" y="510" width="390" height="72" rx="6" fill="#1E3A5F"/>
             <ellipse cx="1875" cy="735" rx="76" ry="108" fill="#DC2626"/>
             <rect x="1835" y="618" width="80" height="18" rx="4" fill="#111111"/>
             <rect x="1835" y="834" width="80" height="18" rx="4" fill="#111111"/>
             <text x="1875" y="756" text-anchor="middle" fill="#FEF3C7" font-size="54" font-weight="900" font-family="serif">麵</text>`,
            2560,
            1440
          ),
          textLayer('부제', 'NOODLE  ·  DONBURI  ·  HOME IZAKAYA', 560, 616, 1140, 36, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 22,
            color: '#FBBF24',
            letterSpacing: 4,
          }),
          textLayer('채널명', '오늘 밤 라멘 한 그릇', 556, 666, 1180, 122, {
            ...f('AM_JeonjuWanpanbonGakB', '전주완판본 각체 B'),
            fontSize: 94,
            color: '#FFFBEB',
          }),
          textLayer('설명', '깊은 육수 비법 · 초간단 덮밥 · 이자카야 안주 레시피', 560, 804, 1140, 44, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#E7D8C9',
          }),
        ]
      ),
  },
  {
    id: 'cooking-brunch-bistro',
    category: '요리 · 레시피',
    name: '파리지앵 · 브런치 비스트로',
    description: '크림 & 포레스트 그린 클래식 메뉴판 프레임, 마루부리 Bold',
    create: () =>
      makeDoc(
        '브런치 비스트로',
        { mode: 'solid', color1: '#FAF6EE', color2: '#FAF6EE', gradientAngle: 90 },
        [
          rectLayer('그린 메뉴 외곽선', 580, 540, 1400, 360, '#FFFFFF', 12, '#14532D', 6),
          rectLayer('안쪽 얇은 테두리', 598, 558, 1364, 324, 'transparent', 6, '#86EFAC', 2),
          textLayer('메뉴 상단', 'ALL DAY BRUNCH  ·  PASTA  ·  WINE', 640, 592, 1280, 36, {
            ...f('AM_SUIT_Regular', '수트 (SUIT)'),
            fontSize: 22,
            color: '#15803D',
            align: 'center',
            letterSpacing: 6,
          }),
          textLayer('채널명', '주말의 작은 비스트로', 640, 646, 1280, 118, {
            ...f('AM_MaruBuri_Bold', '마루부리 Bold'),
            fontSize: 90,
            color: '#14532D',
            align: 'center',
          }),
          textLayer('설명', '집에서 즐기는 호텔식 브런치 · 원팬 파스타 레시피', 640, 786, 1280, 44, {
            ...f('AM_GowunBatang_Regular', '고운바탕'),
            fontSize: 28,
            color: '#3F6212',
            align: 'center',
          }),
        ]
      ),
  },
  {
    id: 'cooking-vegan-fresh',
    category: '요리 · 레시피',
    name: '비건 · 프레시 샐러드 보울',
    description: '상큼한 라임/화이트 분할 + 시트러스/잎사귀 그래픽',
    create: () =>
      makeDoc(
        '프레시 샐러드 보울',
        { mode: 'gradient', color1: '#F7FEE7', color2: '#ECFCCB', gradientAngle: 120 },
        [
          svgLayer(
            '시트러스 & 보태니컬 그래픽',
            1560,
            520,
            420,
            400,
            `<circle cx="210" cy="200" r="155" fill="#84CC16" opacity="0.22"/>
             <circle cx="210" cy="200" r="115" fill="#BEF264" stroke="#4D7C0F" stroke-width="6"/>
             <path d="M210,105 L210,295 M115,200 L305,200 M142,132 L278,268 M278,132 L142,268" stroke="#F7FEE7" stroke-width="8"/>
             <circle cx="210" cy="200" r="24" fill="#F7FEE7"/>`,
            420,
            400
          ),
          textLayer('배지', 'PLANT-BASED  ·  HEALTHY BOWL', 560, 586, 940, 38, {
            ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'),
            fontSize: 22,
            color: '#4D7C0F',
            letterSpacing: 4,
          }),
          textLayer('채널명', '그린 테이블 레시피', 556, 638, 980, 118, {
            ...f('AM_BookkGothic_Bold', '부크크 고딕 B'),
            fontSize: 92,
            color: '#1A2E05',
          }),
          textLayer('설명', '가볍고 맛있는 비건 요리 · 다이어트 샐러드 드레싱', 560, 774, 940, 46, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#3F6212',
          }),
        ]
      ),
  },
  {
    id: 'cooking-dessert-patisserie',
    category: '요리 · 레시피',
    name: '파티스리 · 마카롱 디저트',
    description: '파스텔 스트로베리 크림 + 골드 필리그리 테두리, 고운바탕',
    create: () =>
      makeDoc(
        '파티스리 디저트',
        { mode: 'gradient', color1: '#FFF1F2', color2: '#FCE7F3', gradientAngle: 135 },
        [
          rectLayer('파티스리 카드', 620, 548, 1320, 344, 'rgba(255,255,255,0.88)', 28, '#F472B6', 4),
          textLayer('프랑스어 라벨', 'PATISSERIE  ·  HOME BAKING', 680, 592, 1200, 36, {
            ...f('AM_SUIT_Regular', '수트 (SUIT)'),
            fontSize: 22,
            color: '#DB2777',
            align: 'center',
            letterSpacing: 6,
          }),
          textLayer('채널명', '슈가 블룸 베이킹', 680, 646, 1200, 118, {
            ...f('AM_GowunBatang_Regular', '고운바탕'),
            fontSize: 94,
            color: '#831843',
            align: 'center',
          }),
          textLayer('설명', '구움과자 · 케이크 데코 · 실패 없는 오븐 레시피', 680, 786, 1200, 44, {
            ...f('AM_Cafe24Danjunghae', '카페24 단정해'),
            fontSize: 28,
            color: '#9D174D',
            align: 'center',
          }),
        ]
      ),
  },

  // === 교육 · 강의 (+4) ===
  {
    id: 'edu-math-geometry',
    category: '교육 · 강의',
    name: '수학 · 기하학 화이트보드',
    description: '도트 그리드 보드 + 좌표축/함수 곡선 SVG, G마켓 산스 B',
    create: () =>
      makeDoc(
        '수학 기하학 노트',
        { mode: 'solid', color1: '#F8FAFC', color2: '#F8FAFC', gradientAngle: 90 },
        [
          svgLayer(
            '좌표계 & 사인 곡선',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<defs><pattern id="mdot" width="40" height="40" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="2" fill="#CBD5E1"/></pattern></defs>
             <rect width="2560" height="1440" fill="url(#mdot)"/>
             <line x1="1540" y1="720" x2="2010" y2="720" stroke="#334155" stroke-width="3"/>
             <line x1="1775" y1="545" x2="1775" y2="895" stroke="#334155" stroke-width="3"/>
             <path d="M1555,720 Q1665,550 1775,720 T1995,720" fill="none" stroke="#2563EB" stroke-width="6"/>
             <circle cx="1775" cy="720" r="8" fill="#EF4444"/>`,
            2560,
            1440
          ),
          textLayer('태그', 'MATH  ·  LOGIC  ·  CONCEPT', 560, 582, 920, 38, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 24,
            color: '#2563EB',
            letterSpacing: 4,
          }),
          textLayer('채널명', '눈으로 푸는 수학', 556, 636, 940, 118, {
            ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'),
            fontSize: 94,
            color: '#0F172A',
          }),
          textLayer('설명', '중고등 수학 개념 · 기하 시각화 · 수능 킬러 문항 해설', 560, 774, 920, 46, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#475569',
          }),
        ]
      ),
  },
  {
    id: 'edu-lang-flashcard',
    category: '교육 · 강의',
    name: '외국어 · 데일리 플래시카드',
    description: '코랄/네이비 분할 + 기울어진 단어 암기 카드 UI',
    create: () =>
      makeDoc(
        '외국어 플래시카드',
        { mode: 'gradient', color1: '#1E293B', color2: '#312E81', gradientAngle: 120 },
        [
          rectLayer('플래시카드 뒷장', 1530, 560, 440, 300, '#FDBA74', 24, '#FFFFFF', 0, false, 6),
          rectLayer('플래시카드 앞장', 1515, 565, 440, 300, '#FFFFFF', 24, '#F97316', 5, false, -3),
          textLayer('카드 단어', 'Break a leg!\n[행운을 빌어!]', 1545, 646, 380, 136, {
            ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'),
            fontSize: 40,
            color: '#1E293B',
            align: 'center',
            lineHeight: 1.45,
          }, -3),
          textLayer('라벨', 'DAILY ENGLISH  ·  SPEAKING', 560, 584, 880, 38, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 24,
            color: '#FB923C',
            letterSpacing: 4,
          }),
          textLayer('채널명', '하루 5분 원어민 영어', 556, 636, 920, 118, {
            ...f('AM_BookkGothic_Bold', '부크크 고딕 B'),
            fontSize: 88,
            color: '#FFFFFF',
          }),
          textLayer('설명', '실전 회화 표현 · 미드 쉐도잉 · 발음 교정 루틴', 560, 774, 880, 46, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#CBD5E1',
          }),
        ]
      ),
  },
  {
    id: 'edu-science-cosmos',
    category: '교육 · 강의',
    name: '과학 · 우주 천체 랩',
    description: '딥 스페이스 성운 + 원자/행성 궤도 링 SVG, 시안 발광',
    create: () =>
      makeDoc(
        '우주 과학 랩',
        { mode: 'gradient', color1: '#040714', color2: '#0F1C3F', gradientAngle: 135 },
        [
          svgLayer(
            '원자 궤도 & 행성 그래픽',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<ellipse cx="1790" cy="720" rx="190" ry="68" fill="none" stroke="rgba(56,189,248,0.65)" stroke-width="3" transform="rotate(30 1790 720)"/>
             <ellipse cx="1790" cy="720" rx="190" ry="68" fill="none" stroke="rgba(167,139,250,0.65)" stroke-width="3" transform="rotate(-30 1790 720)"/>
             <ellipse cx="1790" cy="720" rx="190" ry="68" fill="none" stroke="rgba(52,211,153,0.55)" stroke-width="3" transform="rotate(90 1790 720)"/>
             <circle cx="1790" cy="720" r="32" fill="#38BDF8"/>`,
            2560,
            1440
          ),
          textLayer('태그', 'PHYSICS  ·  ASTRONOMY  ·  SCIENCE', 560, 582, 960, 38, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 24,
            color: '#38BDF8',
            letterSpacing: 5,
          }),
          textLayer('채널명', '코스모스 과학실', 556, 636, 980, 118, {
            ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'),
            fontSize: 96,
            color: '#FFFFFF',
            useGradient: true,
            gradientColorEnd: '#A78BFA',
            gradientAngle: 90,
          }),
          textLayer('설명', '양자역학부터 우주 탄생까지, 교양 과학 스토리텔링', 560, 774, 960, 46, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#CBD5E1',
          }),
        ]
      ),
  },
  {
    id: 'edu-study-with-me',
    category: '교육 · 강의',
    name: '스터디 윗 미 · 뽀모도로 타이머',
    description: '차분한 미드나잇 데스크 + 50:00 타이머 위젯 카드',
    create: () =>
      makeDoc(
        '스터디 윗 미 타이머',
        { mode: 'gradient', color1: '#18181B', color2: '#27272A', gradientAngle: 180 },
        [
          rectLayer('뽀모도로 위젯', 560, 560, 420, 320, '#09090B', 28, '#A78BFA', 4),
          textLayer('타이머 라벨', 'FOCUS TIMER', 590, 598, 360, 32, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 20,
            color: '#A78BFA',
            align: 'center',
            letterSpacing: 4,
          }),
          textLayer('타이머 시간', '50:00', 590, 646, 360, 118, {
            ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'),
            fontSize: 94,
            color: '#FFFFFF',
            align: 'center',
          }),
          textLayer('휴식 안내', '50분 집중 · 10분 휴식', 590, 788, 360, 40, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 24,
            color: '#A1A1AA',
            align: 'center',
          }),
          textLayer('라벨', 'STUDY WITH ME  ·  AMBIENT', 1040, 594, 960, 36, {
            ...f('AM_SUIT_Regular', '수트 (SUIT)'),
            fontSize: 22,
            color: '#C4B5FD',
            letterSpacing: 5,
          }),
          textLayer('채널명', '함께 공부하는 밤', 1036, 646, 980, 118, {
            ...f('AM_MaruBuri_Bold', '마루부리 Bold'),
            fontSize: 92,
            color: '#FAFAFA',
          }),
          textLayer('설명', '빗소리 · 백색소음 · 매일 저녁 실시간 공부 인증', 1040, 782, 960, 46, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#D4D4D8',
          }),
        ]
      ),
  },

  // === 여행 · 사진 (+4) ===
  {
    id: 'travel-passport-stamps',
    category: '여행 · 사진',
    name: '여권 스탬프 · 세계 일주',
    description: '빈티지 크라프트지 + 원형 출입국 스탬프 SVG + 항로 점선',
    create: () =>
      makeDoc(
        '여권 스탬프 세계여행',
        { mode: 'gradient', color1: '#F5EFE6', color2: '#E8DCC8', gradientAngle: 135 },
        [
          svgLayer(
            '출입국 스탬프 & 비행 항로',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<path d="M520,840 Q1280,460 2040,800" fill="none" stroke="#9A3412" stroke-width="3" stroke-dasharray="10 10" opacity="0.45"/>
             <g transform="translate(560,550) rotate(-14)" opacity="0.72">
               <circle cx="95" cy="95" r="85" fill="none" stroke="#B91C1C" stroke-width="5"/>
               <circle cx="95" cy="95" r="68" fill="none" stroke="#B91C1C" stroke-width="2" stroke-dasharray="6 4"/>
               <text x="95" y="92" text-anchor="middle" fill="#B91C1C" font-size="22" font-weight="800" font-family="sans-serif">DEPARTED</text>
               <text x="95" y="122" text-anchor="middle" fill="#B91C1C" font-size="20" font-weight="700" font-family="sans-serif">ICN · 2026</text>
             </g>
             <g transform="translate(1795,620) rotate(12)" opacity="0.68">
               <rect x="0" y="0" width="200" height="120" rx="14" fill="none" stroke="#1D4ED8" stroke-width="5"/>
               <text x="100" y="54" text-anchor="middle" fill="#1D4ED8" font-size="22" font-weight="800" font-family="sans-serif">ARRIVAL</text>
               <text x="100" y="88" text-anchor="middle" fill="#1D4ED8" font-size="20" font-weight="700" font-family="sans-serif">WORLD TOUR</text>
             </g>`,
            2560,
            1440
          ),
          textLayer('채널명', '여권 가득 세계일주', 760, 624, 1040, 122, {
            ...f('AM_BMEULJIROTTF', '배민 을지로체'),
            fontSize: 96,
            color: '#292524',
            align: 'center',
          }),
          textLayer('설명', '50개국 배낭여행 · 항공권 꿀팁 · 현지 문화 탐방기', 760, 766, 1040, 46, {
            ...f('AM_Cafe24Danjunghae', '카페24 단정해'),
            fontSize: 30,
            color: '#78350F',
            align: 'center',
          }),
        ]
      ),
  },
  {
    id: 'travel-ocean-resort',
    category: '여행 · 사진',
    name: '오션 블루 · 휴양지 브이로그',
    description: '터콰이즈-딥씨 바다 그라데이션 + 겹겹이 파도 곡선',
    create: () =>
      makeDoc(
        '오션 휴양지 여행',
        { mode: 'gradient', color1: '#0284C7', color2: '#0F766E', gradientAngle: 135 },
        [
          svgLayer(
            '겹겹이 파도 그래픽',
            0,
            760,
            CANVAS_WIDTH,
            680,
            `<path d="M0,120 Q420,40 860,120 T1720,120 T2560,120 V680 H0 Z" fill="rgba(255,255,255,0.16)"/>
             <path d="M0,185 Q480,105 960,185 T1920,185 T2560,185 V680 H0 Z" fill="rgba(255,255,255,0.22)"/>`,
            2560,
            680
          ),
          textLayer('키커', 'ISLAND  ·  RESORT  ·  SUMMER VLOG', 640, 586, 1280, 36, {
            ...f('AM_SUIT_Regular', '수트 (SUIT)'),
            fontSize: 24,
            color: '#BAE6FD',
            align: 'center',
            letterSpacing: 7,
          }),
          textLayer('채널명', '푸른 바다로 떠나다', 640, 642, 1280, 120, {
            ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'),
            fontSize: 96,
            color: '#FFFFFF',
            align: 'center',
            shadowEnabled: true,
          }),
          textLayer('설명', '제주 · 동남아 휴양지 · 호캉스 & 스노클링 가이드', 640, 782, 1280, 44, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#E0F2FE',
            align: 'center',
          }),
        ]
      ),
  },
  {
    id: 'travel-viewfinder-rec',
    category: '여행 · 사진',
    name: '카메라 뷰파인더 · 4K REC',
    description: '시네마 다크 + 뷰파인더 코너 브래킷 + ● REC 4K 60P HUD',
    create: () =>
      makeDoc(
        '4K 뷰파인더 여행',
        { mode: 'gradient', color1: '#090D16', color2: '#1E293B', gradientAngle: 160 },
        [
          svgLayer(
            '뷰파인더 HUD 브래킷',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<g stroke="#FFFFFF" stroke-width="4" fill="none" opacity="0.85">
               <path d="M550,600 V545 H615"/><path d="M2010,600 V545 H1945"/>
               <path d="M550,840 V895 H615"/><path d="M2010,840 V895 H1945"/>
             </g>
             <circle cx="628" cy="590" r="10" fill="#EF4444"/>
             <line x1="1256" y1="720" x2="1304" y2="720" stroke="rgba(255,255,255,0.4)" stroke-width="2"/>
             <line x1="1280" y1="696" x2="1280" y2="744" stroke="rgba(255,255,255,0.4)" stroke-width="2"/>`,
            2560,
            1440
          ),
          textLayer('REC 표시', 'REC  00:42:18', 652, 574, 300, 34, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 22,
            color: '#F87171',
            letterSpacing: 3,
          }),
          textLayer('화질 표시', '4K 60P  ·  LOG', 1680, 574, 280, 34, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 22,
            color: '#CBD5E1',
            align: 'right',
            letterSpacing: 2,
          }),
          textLayer('채널명', 'FRAME THE WORLD', 640, 646, 1280, 120, {
            ...f('AM_BookkGothic_Bold', '부크크 고딕 B'),
            fontSize: 96,
            color: '#FFFFFF',
            align: 'center',
            letterSpacing: 8,
          }),
          textLayer('설명', '시네마틱 여행 필름 · 드론 촬영 · 컬러 그레이딩', 640, 788, 1280, 44, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#94A3B8',
            align: 'center',
          }),
        ]
      ),
  },
  {
    id: 'travel-train-window',
    category: '여행 · 사진',
    name: '기차 여행 · 골든아워 창가',
    description: '노을빛 골든아워 그라데이션 + 둥근 기차 창문 프레임',
    create: () =>
      makeDoc(
        '기차 여행 노을',
        { mode: 'gradient', color1: '#431407', color2: '#D97706', gradientAngle: 180 },
        [
          rectLayer('기차 창문 프레임', 580, 540, 1400, 360, 'rgba(28,16,12,0.34)', 70, '#FDE68A', 5),
          circleLayer('노을 태양', 1200, 610, 160, 'rgba(254,240,138,0.28)'),
          textLayer('노선', 'LOCAL TRAIN  ·  SLOW TRAVEL', 660, 588, 1240, 36, {
            ...f('AM_MaruBuri_Light', '마루부리 Light'),
            fontSize: 22,
            color: '#FEF3C7',
            align: 'center',
            letterSpacing: 6,
          }),
          textLayer('채널명', '노을 실은 완행열차', 660, 646, 1240, 118, {
            ...f('AM_YeongwolTTF', '영월체'),
            fontSize: 94,
            color: '#FFFFFF',
            align: 'center',
            shadowEnabled: true,
          }),
          textLayer('설명', '국내 기차여행 · 소도시 산책 · 감성 풍경 에세이', 660, 786, 1240, 44, {
            ...f('AM_GowunBatang_Regular', '고운바탕'),
            fontSize: 28,
            color: '#FDE68A',
            align: 'center',
          }),
        ]
      ),
  },
];
