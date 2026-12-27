import { CANVAS_HEIGHT, CANVAS_WIDTH } from '../../types/editor';
import type { StarterTemplate } from '../starterTemplates';
import { f, makeDoc, rectLayer, svgLayer, textLayer } from './helpers';

// +13 templates: 요리·레시피 (+1), 교육·강의 (+1), 여행·사진 (+2), 비즈니스·뉴스 (+3), 운동·피트니스 (+3), 엔터·예능 (+3)
export const KNOWLEDGE_AND_FUN_TEMPLATES: StarterTemplate[] = [
  // === 요리 · 레시피 (+1 -> total 4) ===
  {
    id: 'cooking-midnight-bar',
    category: '요리 · 레시피',
    name: '야식 · 심야 식당 네온',
    description: '다크 차콜 + 웜 오렌지 네온 간판 프레임, 배민 을지로체',
    create: () =>
      makeDoc(
        '심야 야식 식당',
        { mode: 'gradient', color1: '#14110F', color2: '#2B1B12', gradientAngle: 145 },
        [
          rectLayer('간판 네온 프레임', 660, 560, 1240, 320, 'rgba(0,0,0,0.45)', 18, '#FB923C', 6),
          textLayer('상단 영업시간', 'OPEN  21:00 ~ 02:00  ·  MIDNIGHT KITCHEN', 700, 594, 1160, 36, { ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'), fontSize: 22, color: '#FDBA74', align: 'center', letterSpacing: 4 }),
          textLayer('채널명', '골목 심야 안주집', 700, 646, 1160, 122, { ...f('AM_BMEULJIROTTF', '배민 을지로체'), fontSize: 102, color: '#FFFFFF', align: 'center', shadowEnabled: true, shadowColor: 'rgba(251,146,60,0.75)', shadowBlur: 24 }),
          textLayer('설명', '집에서 뚝딱 만드는 혼술 안주 & 야식 레시피', 700, 790, 1160, 44, { ...f('AM_GmarketSansTTFMedium', 'G마켓 산스 M'), fontSize: 28, color: '#FED7AA', align: 'center' }),
        ]
      ),
  },

  // === 교육 · 강의 (+1 -> total 4) ===
  {
    id: 'edu-chalk-lecture',
    category: '교육 · 강의',
    name: '칠판 · 핵심 요약 강의실',
    description: '클래식 딥그린 칠판 + 3포인트 요약 띠, 부크크 고딕 B',
    create: () =>
      makeDoc(
        '핵심 요약 강의실',
        { mode: 'gradient', color1: '#1B3A2F', color2: '#264D3F', gradientAngle: 135 },
        [
          rectLayer('칠판 프레임', 540, 534, 1480, 372, 'transparent', 10, '#C28E5C', 10),
          textLayer('과목 태그', 'EASY  SUMMARY  LECTURE', 600, 578, 860, 36, { ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'), fontSize: 22, color: '#FDE68A', letterSpacing: 4 }),
          textLayer('채널명', '10분 핵심 강의', 596, 628, 1080, 120, { ...f('AM_BookkGothic_Bold', '부크크 고딕 B'), fontSize: 98, color: '#FFFFFF' }),
          textLayer('체크 리스트', '✓ 개념 정리    ✓ 실전 문제    ✓ 시험 대비 팁', 600, 774, 1240, 54, { ...f('AM_Cafe24Danjunghae', '카페24 단정해'), fontSize: 32, color: '#D1FAE5' }),
        ]
      ),
  },

  // === 여행 · 사진 (+2 -> total 4) ===
  {
    id: 'travel-boarding-pass',
    category: '여행 · 사진',
    name: '항공권 티켓 패스',
    description: '크림 보딩패스+절취선 점선, G마켓 산스 B',
    create: () =>
      makeDoc(
        '보딩패스 여행',
        { mode: 'gradient', color1: '#0C4A6E', color2: '#0284C7', gradientAngle: 120 },
        [
          rectLayer('항공권 바디', 580, 558, 1400, 324, '#FFFFFF', 22),
          rectLayer('우측 스텁 영역', 1580, 558, 400, 324, '#E0F2FE', 22),
          svgLayer('절취선', 1578, 566, 4, 308, `<line x1="2" y1="0" x2="2" y2="308" stroke="#0284C7" stroke-width="3" stroke-dasharray="10 8"/>`, 4, 308),
          textLayer('출발-도착', 'SEL  ✈  WORLD', 630, 594, 880, 42, { ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'), fontSize: 28, color: '#0284C7', letterSpacing: 4 }),
          textLayer('채널명', '떠나는 지구 여행', 626, 650, 900, 110, { ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'), fontSize: 82, color: '#0F172A' }),
          textLayer('설명', '배낭여행 · 항공 꿀팁 · 로컬 맛집 브이로그', 630, 782, 900, 44, { ...f('AM_PretendardVariable', '프리텐다드'), fontSize: 28, color: '#475569' }),
          textLayer('게이트', 'GATE\n07', 1620, 616, 320, 128, { ...f('AM_Jalnan', '여기어때 잘난체'), fontSize: 54, color: '#0369A1', align: 'center', lineHeight: 1.15 }),
          textLayer('업로드', 'EVERY SUN 19:00', 1620, 782, 320, 36, { ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'), fontSize: 22, color: '#0C4A6E', align: 'center' }),
        ]
      ),
  },
  {
    id: 'travel-photo-gallery',
    category: '여행 · 사진',
    name: '사진 작가 · 갤러리 액자',
    description: '매트 차콜 + 화이트 여백 액자 프레임, 영월체',
    create: () =>
      makeDoc(
        '사진 갤러리',
        { mode: 'solid', color1: '#1A1A1D', color2: '#1A1A1D', gradientAngle: 90 },
        [
          rectLayer('화이트 갤러리 매트', 640, 540, 1280, 360, '#FAFAFA', 2),
          rectLayer('안쪽 다크 프레임', 668, 568, 1224, 304, '#18181B', 0),
          textLayer('채널명', '빛과 풍경의 기록', 700, 636, 1160, 114, { ...f('AM_YeongwolTTF', '영월체'), fontSize: 88, color: '#FAFAFA', align: 'center', letterSpacing: 6 }),
          textLayer('카메라 스펙', 'PHOTOGRAPHY  ·  COLOR GRADING  ·  TRAVEL', 700, 774, 1160, 38, { ...f('AM_SUIT_Regular', '수트 (SUIT)'), fontSize: 22, color: '#A1A1AA', align: 'center', letterSpacing: 5 }),
        ]
      ),
  },

  // === 비즈니스 · 뉴스 (+3 -> total 4) ===
  {
    id: 'biz-economy-ticker',
    category: '비즈니스 · 뉴스',
    name: '경제 뉴스 · 상승 차트',
    description: '딥 네이비 + 에메랄드 상승선, 프리텐다드 + G마켓 산스',
    create: () =>
      makeDoc(
        '경제 브리핑',
        { mode: 'gradient', color1: '#0A1929', color2: '#0F2942', gradientAngle: 120 },
        [
          svgLayer(
            '상승 그래프 배경',
            0,
            520,
            CANVAS_WIDTH,
            400,
            `<polyline points="0,340 420,290 780,310 1160,210 1560,240 1980,100 2560,60" fill="none" stroke="#10B981" stroke-width="6" opacity="0.5"/>
             <polyline points="0,340 420,290 780,310 1160,210 1560,240 1980,100 2560,60 2560,400 0,400" fill="rgba(16,185,129,0.08)"/>`,
            2560,
            400
          ),
          rectLayer('하단 티커 바', 0, 876, CANVAS_WIDTH, 56, '#065F46', 0),
          textLayer('티커 문구', '● ECONOMY   ● MARKET TREND   ● STARTUP BRIEFING   ● 매일 아침 7시 핵심 요약', 560, 888, 1440, 34, { ...f('AM_PretendardVariable', '프리텐다드'), fontSize: 22, color: '#D1FAE5', align: 'center' }),
          textLayer('채널명', '모닝 경제 리포트', 580, 610, 1280, 118, { ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'), fontSize: 96, color: '#FFFFFF' }),
          textLayer('설명', '복잡한 글로벌 뉴스를 5분 만에 정리합니다', 584, 748, 1120, 46, { ...f('AM_PretendardVariable', '프리텐다드'), fontSize: 30, color: '#A7F3D0' }),
        ]
      ),
  },
  {
    id: 'biz-editorial-navy',
    category: '비즈니스 · 뉴스',
    name: '화이트 · 네이비 칼럼형',
    description: '깔끔한 좌측 네이비 바, 부크크 명조 B 권위 있는 타이포',
    create: () =>
      makeDoc(
        '화이트 네이비 칼럼',
        { mode: 'solid', color1: '#F8FAFC', color2: '#F8FAFC', gradientAngle: 90 },
        [
          rectLayer('좌측 네이비 블록', 0, 0, 740, CANVAS_HEIGHT, '#0F172A', 0),
          rectLayer('골드 세로선', 740, 0, 10, CANVAS_HEIGHT, '#CA8A04', 0),
          textLayer('채널명', '비즈니스\n인사이트', 820, 588, 1120, 210, { ...f('AM_BookkMyungjo_Bold', '부크크 명조 B'), fontSize: 90, color: '#0F172A', lineHeight: 1.15 }),
          textLayer('부제', '마케팅 · 리더십 · 브랜드 전략 칼럼', 824, 814, 1080, 44, { ...f('AM_SUIT_Regular', '수트 (SUIT)'), fontSize: 28, color: '#475569' }),
          textLayer('좌측 라벨', 'WEEKLY\nCOLUMN', 515, 650, 190, 110, { ...f('AM_MaruBuri_Bold', '마루부리 Bold'), fontSize: 32, color: '#FACC15', align: 'right', lineHeight: 1.3 }),
        ]
      ),
  },
  {
    id: 'biz-startup-orange',
    category: '비즈니스 · 뉴스',
    name: '스타트업 · 성장 뱃지',
    description: '차콜+오렌지 포인트 카드, 부크크 고딕 B',
    create: () =>
      makeDoc(
        '스타트업 성장',
        { mode: 'gradient', color1: '#18181B', color2: '#27272A', gradientAngle: 120 },
        [
          textLayer('뱃지', 'STARTUP & PRODUCT', 575, 578, 340, 46, { ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'), fontSize: 22, color: '#18181B', align: 'center', boxEnabled: true, boxColor: '#FA8900', boxPaddingX: 22, boxPaddingY: 8, boxRadius: 6 }),
          textLayer('채널명', '그로스 메이커스', 570, 646, 1280, 118, { ...f('AM_BookkGothic_Bold', '부크크 고딕 B'), fontSize: 98, color: '#FFFFFF' }),
          textLayer('설명', '1인 창업 · SaaS 운영 · 실전 마케팅 사례 분석', 575, 782, 1180, 48, { ...f('AM_PretendardVariable', '프리텐다드'), fontSize: 30, color: '#E4E4E7' }),
          rectLayer('우측 KPI 카드', 1620, 595, 360, 250, 'rgba(250,137,0,0.12)', 16, '#FA8900', 3),
          textLayer('KPI', '매주\n월요일\n오전 8시', 1640, 628, 320, 184, { ...f('AM_Jalnan', '여기어때 잘난체'), fontSize: 44, color: '#FA8900', align: 'center', lineHeight: 1.32 }),
        ]
      ),
  },

  // === 운동 · 피트니스 (+3 -> total 4) ===
  {
    id: 'fit-running-track',
    category: '운동 · 피트니스',
    name: '러닝 트랙 · 네온 레인',
    description: '레드 트랙 곡선 라인, 신라 문화체B 스피드 타이포',
    create: () =>
      makeDoc(
        '러닝 트랙',
        { mode: 'gradient', color1: '#7F1D1D', color2: '#991B1B', gradientAngle: 120 },
        [
          svgLayer(
            '트랙 레인 라인',
            0,
            510,
            CANVAS_WIDTH,
            420,
            `<g stroke="rgba(255,255,255,0.38)" stroke-width="5" fill="none">
               <line x1="0" y1="70" x2="2560" y2="70"/><line x1="0" y1="350" x2="2560" y2="350"/>
               <line x1="0" y1="210" x2="2560" y2="210" stroke-dasharray="28 20"/>
             </g>`,
            2560,
            420
          ),
          textLayer('채널명', 'RUN FASTER', 640, 608, 1280, 126, { ...f('AM_Shilla_Culture_B_', '신라 문화체B'), fontSize: 112, color: '#FFFFFF', align: 'center', shadowEnabled: true }),
          textLayer('설명', '마라톤 · 10KM 기록 단축 · 러닝화 솔직 리뷰', 640, 756, 1280, 48, { ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'), fontSize: 30, color: '#FEF08A', align: 'center' }),
        ]
      ),
  },
  {
    id: 'fit-yoga-calm',
    category: '운동 · 피트니스',
    name: '요가 · 필라테스 웜 톤',
    description: '테라코타/크림 아치형 데코, 마루부리 Regular',
    create: () =>
      makeDoc(
        '요가 필라테스',
        { mode: 'gradient', color1: '#FAF5EF', color2: '#F2E6DA', gradientAngle: 180 },
        [
          rectLayer('중앙 부드러운 아치 카드', 620, 550, 1320, 340, 'rgba(255,255,255,0.85)', 170, '#C28B6E', 3),
          textLayer('라벨', 'YOGA  ·  PILATES  ·  STRETCHING', 680, 598, 1200, 36, { ...f('AM_SUIT_Regular', '수트 (SUIT)'), fontSize: 22, color: '#9A6348', align: 'center', letterSpacing: 6 }),
          textLayer('채널명', '숨과 균형의 시간', 680, 650, 1200, 114, { ...f('AM_MaruBuri_Regular', '마루부리 Regular'), fontSize: 88, color: '#4A3327', align: 'center' }),
          textLayer('설명', '하루 15분 거북목 · 허리 스트레칭 홈트', 680, 784, 1200, 44, { ...f('AM_GowunBatang_Regular', '고운바탕'), fontSize: 28, color: '#7C543E', align: 'center' }),
        ]
      ),
  },
  {
    id: 'fit-gym-neon',
    category: '운동 · 피트니스',
    name: '웨이트 트레이닝 · 다크 민트',
    description: '그라데이션 사선 밴드 + 강렬한 볼드, 잘난체 고딕',
    create: () =>
      makeDoc(
        '웨이트 네온',
        { mode: 'solid', color1: '#0B0F10', color2: '#0B0F10', gradientAngle: 90 },
        [
          rectLayer('민트 액센트 바', 560, 578, 16, 284, '#2DD4BF', 8),
          textLayer('태그', 'STRENGTH  ·  NUTRITION  ·  FORM', 602, 578, 980, 38, { ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'), fontSize: 24, color: '#2DD4BF', letterSpacing: 4 }),
          textLayer('채널명', '아이언 루틴 랩', 598, 632, 1240, 124, { ...f('AM_JalnanGothicTTF', '여기어때 잘난체 고딕'), fontSize: 102, color: '#FFFFFF' }),
          textLayer('설명', '과학적인 분할 운동 · 부상 없는 자세 교정 가이드', 602, 774, 1140, 48, { ...f('AM_PretendardVariable', '프리텐다드'), fontSize: 30, color: '#CBD5E1' }),
        ]
      ),
  },

  // === 엔터 · 예능 (+3 -> total 4) ===
  {
    id: 'ent-podcast-mic',
    category: '엔터 · 예능',
    name: '팟캐스트 · 라디오 부스',
    description: '딥 버건디 + 좌측 ON AIR 사인 + 음파 링, 부크크 고딕 B',
    create: () =>
      makeDoc(
        '라디오 팟캐스트',
        { mode: 'gradient', color1: '#1E1024', color2: '#4A1D3D', gradientAngle: 135 },
        [
          textLayer('ON AIR 박스', 'ON AIR', 575, 595, 250, 86, { ...f('AM_Jalnan', '여기어때 잘난체'), fontSize: 44, color: '#FFFFFF', align: 'center', boxEnabled: true, boxColor: '#E62E2D', boxPaddingX: 28, boxPaddingY: 16, boxRadius: 12 }),
          textLayer('채널명', '심야 수다 라디오', 865, 588, 1120, 118, { ...f('AM_BookkGothic_Bold', '부크크 고딕 B'), fontSize: 94, color: '#FFFFFF' }),
          textLayer('설명', '직장 · 연애 · 고민 사연 상담  매주 목요일 밤 10시', 870, 728, 1100, 50, { ...f('AM_Cafe24Danjunghae', '카페24 단정해'), fontSize: 30, color: '#FBCFE8' }),
          rectLayer('하단 음파 라인', 575, 816, 1400, 6, 'rgba(244,114,182,0.55)', 3),
        ]
      ),
  },
  {
    id: 'ent-movie-cinema',
    category: '엔터 · 예능',
    name: '영화 리뷰 · 시네마 티켓',
    description: '극장 레드 벨벳 커튼 톤, 조선궁서체/고운바탕 포인트',
    create: () =>
      makeDoc(
        '영화 리뷰 시네마',
        { mode: 'gradient', color1: '#140808', color2: '#3B0A0A', gradientAngle: 180 },
        [
          rectLayer('상하단 레터박스 골드선', 540, 540, 1480, 4, '#F59E0B', 2),
          rectLayer('하단 골드선', 540, 896, 1480, 4, '#F59E0B', 2),
          textLayer('상단', 'MOVIE REVIEW  ·  ENDING ANALYSIS', 640, 578, 1280, 38, { ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'), fontSize: 24, color: '#FBBF24', align: 'center', letterSpacing: 6 }),
          textLayer('채널명', '엔딩 크레딧 이후', 640, 634, 1280, 126, { ...f('AM_ChosunCentennial', '조선100년체'), fontSize: 100, color: '#FFFFFF', align: 'center' }),
          textLayer('설명', '놓치기 쉬운 복선과 명장면 해설 · 매주 수·토', 640, 782, 1280, 44, { ...f('AM_MaruBuri_Regular', '마루부리 Regular'), fontSize: 28, color: '#FECACA', align: 'center' }),
        ]
      ),
  },
  {
    id: 'ent-short-challenge',
    category: '엔터 · 예능',
    name: '숏폼 챌린지 · 네온 스티커',
    description: '청록/마젠타 비비드 분할, 날쌘돌이체B 역동 타이포',
    create: () =>
      makeDoc(
        '숏폼 챌린지',
        { mode: 'gradient', color1: '#06B6D4', color2: '#EC4899', gradientAngle: 120 },
        [
          rectLayer('기울어진 화이트 카드', 620, 560, 1320, 320, '#FFFFFF', 24, '#111111', 8, false, -1.5),
          textLayer('채널명', '하루 1분 꿀잼 챌린지!', 660, 616, 1240, 124, { ...f('AM_CallifontSharpie_Bold', '날쌘돌이체B'), fontSize: 94, color: '#111111', align: 'center' }, -1.5),
          textLayer('설명', '매일 오후 6시 업로드 · 구독하고 웃음 충전!', 660, 760, 1240, 48, { ...f('AM_Jalnan', '여기어때 잘난체'), fontSize: 30, color: '#DB2777', align: 'center' }, -1.5),
        ]
      ),
  },
];
