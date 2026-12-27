import { CANVAS_HEIGHT, CANVAS_WIDTH } from '../../types/editor';
import type { StarterTemplate } from '../starterTemplates';
import { circleLayer, f, makeDoc, rectLayer, svgLayer, textLayer } from './helpers';

// +16 templates: 브이로그·일상 (+4), 반려동물·일상 (+4), 뷰티·패션 (+4), 키즈·육아 (+4)
export const LIFESTYLE_AND_BEAUTY_PLUS_TEMPLATES: StarterTemplate[] = [
  // === 브이로그 · 일상 (+4) ===
  {
    id: 'vlog-city-night',
    category: '브이로그 · 일상',
    name: '서울 시티팝 · 네온 나이트',
    description: '노을빛 인디고 하늘 + 도시 스카이라인 실루엣, 영월체',
    create: () =>
      makeDoc(
        '시티팝 나이트 브이로그',
        { mode: 'gradient', color1: '#1E1B4B', color2: '#BE185D', gradientAngle: 180 },
        [
          svgLayer(
            '도시 스카이라인 & 보름달',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<circle cx="1880" cy="600" r="105" fill="#FDE68A" opacity="0.9"/>
             <path d="M0 960 H360 V760 H460 V860 H620 V790 H710 V880 H880 V810 H980 V890 H1560 V820 H1680 V750 H1770 V870 H1960 V780 H2120 V850 H2560 V1440 H0 Z" fill="rgba(15,23,42,0.72)"/>
             <rect x="645" y="818" width="14" height="14" fill="#FDE047"/>
             <rect x="672" y="818" width="14" height="14" fill="#FDE047"/>
             <rect x="1708" y="778" width="14" height="14" fill="#F472B6"/>
             <rect x="1734" y="806" width="14" height="14" fill="#38BDF8"/>`,
            2560,
            1440
          ),
          textLayer('키커', 'SEOUL NIGHT  ·  CITYPOP VLOG', 640, 584, 1280, 38, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 24,
            color: '#FDE68A',
            letterSpacing: 6,
            align: 'center',
          }),
          textLayer('채널명', '우리의 밤은 낮보다', 620, 636, 1320, 122, {
            ...f('AM_YeongwolTTF', '영월체'),
            fontSize: 98,
            color: '#FFFFFF',
            align: 'center',
            shadowEnabled: true,
            shadowColor: 'rgba(190,24,93,0.75)',
            shadowBlur: 22,
          }),
          textLayer('설명', '퇴근 후 산책 · 야경 드라이브 · 소소한 일상 기록', 640, 778, 1280, 44, {
            ...f('AM_Cafe24Danjunghae', '카페24 단정해'),
            fontSize: 28,
            color: '#FCE7F3',
            align: 'center',
          }),
        ]
      ),
  },
  {
    id: 'vlog-coffee-morning',
    category: '브이로그 · 일상',
    name: '모닝 루틴 · 햇살 창가',
    description: '따뜻한 리넨 크림 + 창문 햇살 그림자, 마루부리 Regular',
    create: () =>
      makeDoc(
        '햇살 창가 브이로그',
        { mode: 'gradient', color1: '#FDF8F2', color2: '#EFE4D6', gradientAngle: 135 },
        [
          svgLayer(
            '창살 햇살 그림자',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<g fill="rgba(180,145,110,0.11)">
               <polygon points="0,0 520,0 320,1440 0,1440"/>
               <polygon points="1840,0 2180,0 1980,1440 1640,1440"/>
               <polygon points="2240,0 2560,0 2560,1440 2040,1440"/>
             </g>
             <circle cx="720" cy="720" r="150" fill="none" stroke="rgba(146,112,82,0.35)" stroke-width="2"/>`,
            2560,
            1440
          ),
          textLayer('시간 태그', 'AM 07:30  ·  MORNING ROUTINE', 580, 588, 1400, 36, {
            ...f('AM_SUIT_Regular', '수트 (SUIT)'),
            fontSize: 22,
            color: '#8C6B4F',
            letterSpacing: 6,
            align: 'center',
          }),
          textLayer('채널명', '햇살이 머무는 아침', 580, 642, 1400, 118, {
            ...f('AM_MaruBuri_Regular', '마루부리 Regular'),
            fontSize: 90,
            color: '#3D2E22',
            align: 'center',
          }),
          rectLayer('구분선', 1180, 774, 200, 2, '#A6866A', 1),
          textLayer('설명', '홈카페 · 정리정돈 · 느긋한 주말 브이로그', 580, 796, 1400, 44, {
            ...f('AM_GowunBatang_Regular', '고운바탕'),
            fontSize: 28,
            color: '#6E5540',
            align: 'center',
          }),
        ]
      ),
  },
  {
    id: 'vlog-scrapbook-zine',
    category: '브이로그 · 일상',
    name: '스크랩북 · 콜라주 진',
    description: '파스텔 포스트잇 + 스티커 메모 레이어, 온글잎 의연체',
    create: () =>
      makeDoc(
        '스크랩북 브이로그',
        { mode: 'solid', color1: '#F7F3EB', color2: '#F7F3EB', gradientAngle: 90 },
        [
          rectLayer('좌측 메모지', 560, 550, 380, 320, '#FEF08A', 8, '#EAB308', 2, false, -5),
          rectLayer('우측 메모지', 1610, 555, 380, 320, '#FBCFE8', 8, '#EC4899', 2, false, 5),
          rectLayer('중앙 메인 카드', 800, 555, 960, 330, '#FFFFFF', 12, '#334155', 4),
          rectLayer('상단 테이프', 1190, 532, 180, 40, 'rgba(147,197,253,0.8)', 4, '#FFFFFF', 0, false, -2),
          textLayer('채널명', '나의 소소한 스크랩북', 840, 616, 880, 120, {
            ...f('AM_OwnglyphEuiyeon', '온글잎 의연체'),
            fontSize: 98,
            color: '#1E293B',
            align: 'center',
          }),
          textLayer('설명', '문구 하울 · 다꾸 · 카페 투어 · 매주 수요일', 840, 760, 880, 48, {
            ...f('AM_Cafe24DongdongLight', '카페24 동동'),
            fontSize: 32,
            color: '#64748B',
            align: 'center',
          }),
        ]
      ),
  },
  {
    id: 'vlog-season-window',
    category: '브이로그 · 일상',
    name: '사계절 · 아치 창문 뷰',
    description: '세이지/테라코타 감성 분할 + 아치 창문 프레임',
    create: () =>
      makeDoc(
        '아치 창문 브이로그',
        { mode: 'solid', color1: '#EAE5DC', color2: '#EAE5DC', gradientAngle: 90 },
        [
          rectLayer('우측 테라코타 블록', 1460, 0, 1100, CANVAS_HEIGHT, '#C98A6B', 0),
          svgLayer(
            '아치 창문 프레임',
            1570,
            540,
            340,
            360,
            `<path d="M170,12 C255,12 325,82 325,168 L325,348 L15,348 L15,168 C15,82 85,12 170,12 Z" fill="#F7F3EC" stroke="#FFFFFF" stroke-width="10"/>
             <line x1="170" y1="12" x2="170" y2="348" stroke="#C98A6B" stroke-width="4"/>
             <line x1="15" y1="190" x2="325" y2="190" stroke="#C98A6B" stroke-width="4"/>`,
            340,
            360
          ),
          textLayer('키커', 'FOUR SEASONS  ·  DAILY ARCHIVE', 560, 592, 840, 36, {
            ...f('AM_SUIT_Regular', '수트 (SUIT)'),
            fontSize: 22,
            color: '#7C5844',
            letterSpacing: 4,
          }),
          textLayer('채널명', '창밖의 사계절', 556, 646, 860, 118, {
            ...f('AM_GowunBatang_Regular', '고운바탕'),
            fontSize: 92,
            color: '#2E2622',
          }),
          textLayer('설명', '계절의 빛과 온도를 기록하는 잔잔한 일상 영상', 560, 782, 840, 44, {
            ...f('AM_Cafe24Danjunghae', '카페24 단정해'),
            fontSize: 28,
            color: '#5C4D43',
          }),
        ]
      ),
  },

  // === 반려동물 · 일상 (+4) ===
  {
    id: 'pet-polaroid-wall',
    category: '반려동물 · 일상',
    name: '멍냥이 · 폴라로이드 갤러리',
    description: '버터 크림 배경 + 기울어진 폴라로이드 2장 + 발바닥 테이프',
    create: () =>
      makeDoc(
        '멍냥이 폴라로이드',
        { mode: 'gradient', color1: '#FEF9C3', color2: '#FFEDD5', gradientAngle: 120 },
        [
          rectLayer('폴라로이드 1 (교체 가능)', 545, 535, 310, 360, '#FFFFFF', 10, '#FDBA74', 4, false, -6),
          rectLayer('사진 영역 1', 569, 558, 262, 244, '#FED7AA', 4, '#FFFFFF', 0, false, -6),
          rectLayer('폴라로이드 2 (교체 가능)', 1705, 535, 310, 360, '#FFFFFF', 10, '#FDBA74', 4, false, 6),
          rectLayer('사진 영역 2', 1729, 558, 262, 244, '#FDE68A', 4, '#FFFFFF', 0, false, 6),
          textLayer('채널명', '보송보송 멍냥일기', 880, 616, 800, 120, {
            ...f('AM_Ongeulip_Meetme', '온글잎 밑미'),
            fontSize: 102,
            color: '#9A3412',
            align: 'center',
          }),
          textLayer('설명', '매일매일 귀여운 순간을 모으는 반려동물 앨범 ♥', 880, 756, 800, 48, {
            ...f('AM_Cafe24DongdongLight', '카페24 동동'),
            fontSize: 30,
            color: '#B45309',
            align: 'center',
          }),
        ]
      ),
  },
  {
    id: 'pet-cafe-badge',
    category: '반려동물 · 일상',
    name: '펫 베이커리 · 모카 엠블럼',
    description: '따뜻한 라떼/모카 톤 + 둥근 리본 배지, 코트라 희망체',
    create: () =>
      makeDoc(
        '펫 베이커리 엠블럼',
        { mode: 'gradient', color1: '#F5EBE0', color2: '#E3D5CA', gradientAngle: 180 },
        [
          rectLayer('모카 배지 카드', 660, 548, 1240, 344, '#FFFFFF', 172, '#8B5E3C', 6),
          rectLayer('안쪽 점선 테두리', 678, 566, 1204, 308, 'transparent', 154, '#C89F7B', 3, true),
          textLayer('상단', 'HOMEMADE PET TREATS  &  DAILY', 720, 598, 1120, 36, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 22,
            color: '#8B5E3C',
            align: 'center',
            letterSpacing: 4,
          }),
          textLayer('채널명', '댕댕이 수제간식 공방', 720, 646, 1120, 118, {
            ...f('AM_KOTRA_HOPE', '코트라 희망체'),
            fontSize: 94,
            color: '#4A2C1D',
            align: 'center',
          }),
          textLayer('설명', '건강한 반려견 간식 레시피 & 행복한 먹방 브이로그', 720, 780, 1120, 46, {
            ...f('AM_OwnglyphEuiyeon', '온글잎 의연체'),
            fontSize: 32,
            color: '#7C5338',
            align: 'center',
          }),
        ]
      ),
  },
  {
    id: 'pet-aquarium-calm',
    category: '반려동물 · 일상',
    name: '물생활 · 아쿠아스케이프',
    description: '에메랄드 수중 빛줄기 + 물방울 그래픽, 고운바탕',
    create: () =>
      makeDoc(
        '아쿠아스케이프 물생활',
        { mode: 'gradient', color1: '#042F2E', color2: '#0E7490', gradientAngle: 170 },
        [
          svgLayer(
            '수중 빛줄기 & 물방울',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<polygon points="640,0 880,0 1120,1440 780,1440" fill="rgba(165,243,252,0.08)"/>
             <polygon points="1540,0 1820,0 1620,1440 1320,1440" fill="rgba(165,243,252,0.07)"/>
             <circle cx="660" cy="630" r="24" fill="none" stroke="rgba(165,243,252,0.55)" stroke-width="3"/>
             <circle cx="715" cy="575" r="14" fill="none" stroke="rgba(165,243,252,0.45)" stroke-width="2"/>
             <circle cx="1880" cy="790" r="28" fill="none" stroke="rgba(165,243,252,0.5)" stroke-width="3"/>
             <circle cx="1935" cy="730" r="16" fill="none" stroke="rgba(165,243,252,0.4)" stroke-width="2"/>`,
            2560,
            1440
          ),
          textLayer('태그', 'AQUASCAPE  ·  PLANTED TANK  ·  HEALING', 640, 588, 1280, 36, {
            ...f('AM_SUIT_Regular', '수트 (SUIT)'),
            fontSize: 22,
            color: '#67E8F9',
            letterSpacing: 6,
            align: 'center',
          }),
          textLayer('채널명', '유리창 속 작은 바다', 640, 642, 1280, 118, {
            ...f('AM_GowunBatang_Regular', '고운바탕'),
            fontSize: 92,
            color: '#ECFEFF',
            align: 'center',
          }),
          textLayer('설명', '열대어 · 수초 레이아웃 · 물멍 힐링 타임', 640, 780, 1280, 44, {
            ...f('AM_Cafe24Danjunghae', '카페24 단정해'),
            fontSize: 28,
            color: '#A5F3FC',
            align: 'center',
          }),
        ]
      ),
  },
  {
    id: 'pet-cat-editorial',
    category: '반려동물 · 일상',
    name: '냥이 매거진 · 모던 에디토리얼',
    description: '웜 스톤 그레이 + 고양이 귀 실루엣 프레임, 마루부리 Bold',
    create: () =>
      makeDoc(
        '냥이 모던 매거진',
        { mode: 'solid', color1: '#292524', color2: '#292524', gradientAngle: 90 },
        [
          svgLayer(
            '고양이 실루엣 라인',
            1630,
            555,
            320,
            320,
            `<path d="M70,130 L95,45 L145,95 Q160,92 175,95 L225,45 L250,130 C272,175 262,250 160,268 C58,250 48,175 70,130 Z" fill="rgba(245,158,11,0.16)" stroke="#F59E0B" stroke-width="5"/>
             <circle cx="128" cy="175" r="10" fill="#FDE68A"/>
             <circle cx="192" cy="175" r="10" fill="#FDE68A"/>`,
            320,
            320
          ),
          textLayer('이슈', 'CAT LIFESTYLE  ·  MAGAZINE', 560, 592, 980, 36, {
            ...f('AM_SUIT_Regular', '수트 (SUIT)'),
            fontSize: 22,
            color: '#FBBF24',
            letterSpacing: 6,
          }),
          textLayer('채널명', '고양이의 온도', 556, 646, 1020, 118, {
            ...f('AM_MaruBuri_Bold', '마루부리 Bold'),
            fontSize: 94,
            color: '#FAFAF9',
          }),
          textLayer('설명', '묘생 10년차 집사의 고양이 건강 · 용품 · 일상 기록', 560, 782, 980, 44, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#D6D3D1',
          }),
        ]
      ),
  },

  // === 뷰티 · 패션 (+4) ===
  {
    id: 'beauty-glossy-pink',
    category: '뷰티 · 패션',
    name: '글로시 립 · Y2K 핑크',
    description: '실버 핑크 그라데이션 + Y2K 반짝이 별 + 글로시 필 배지',
    create: () =>
      makeDoc(
        'Y2K 글로시 뷰티',
        { mode: 'gradient', color1: '#FDF2F8', color2: '#FBCFE8', gradientAngle: 135 },
        [
          svgLayer(
            'Y2K 크롬 별 & 하트',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<ellipse cx="1280" cy="720" rx="640" ry="185" fill="none" stroke="rgba(219,39,119,0.28)" stroke-width="3" transform="rotate(-6 1280 720)"/>
             <path d="M640 580l14 38 38 14-38 14-14 38-14-38-38-14 38-14Z" fill="#EC4899"/>
             <path d="M1920 760l12 32 32 12-32 12-12 32-12-32-32-12 32-12Z" fill="#F472B6"/>`,
            2560,
            1440
          ),
          textLayer('배지', 'GLOSSY  ·  MAKEUP  ·  TREND', 680, 584, 1200, 38, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 22,
            color: '#BE185D',
            align: 'center',
            letterSpacing: 6,
          }),
          textLayer('채널명', 'CHERRY GLOW', 620, 636, 1320, 126, {
            ...f('AM_Jalnan', '여기어때 잘난체'),
            fontSize: 108,
            color: '#DB2777',
            align: 'center',
            strokeEnabled: true,
            strokeColor: '#FFFFFF',
            strokeWidth: 8,
            shadowEnabled: true,
            shadowColor: 'rgba(219,39,119,0.28)',
            shadowBlur: 18,
          }),
          textLayer('설명', '신상 립 발색 · 데일리 메이크업 · 올리브영 추천템', 680, 782, 1200, 44, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#831843',
            align: 'center',
          }),
        ]
      ),
  },
  {
    id: 'beauty-perfume-glass',
    category: '뷰티 · 패션',
    name: '니치 향수 · 프로스트 글래스',
    description: '샴페인 베이지 배경 + 반투명 유리 카드, 조선신명조',
    create: () =>
      makeDoc(
        '니치 향수 글래스',
        { mode: 'gradient', color1: '#E7DDD3', color2: '#C8B6A6', gradientAngle: 120 },
        [
          circleLayer('배경 소프트 블롭 1', 560, 470, 420, 'rgba(255,255,255,0.45)'),
          circleLayer('배경 소프트 블롭 2', 1620, 620, 380, 'rgba(164,132,108,0.28)'),
          rectLayer('프로스트 글래스 카드', 660, 556, 1240, 328, 'rgba(255,255,255,0.68)', 20, 'rgba(255,255,255,0.9)', 3),
          textLayer('라벨', 'EAU DE PARFUM  ·  SCENT NOTE', 700, 598, 1160, 34, {
            ...f('AM_SUIT_Regular', '수트 (SUIT)'),
            fontSize: 20,
            color: '#6B5344',
            align: 'center',
            letterSpacing: 7,
          }),
          textLayer('채널명', '향기의 서랍', 700, 650, 1160, 114, {
            ...f('AM_ChosunSm', '조선신명조'),
            fontSize: 92,
            color: '#2D221B',
            align: 'center',
            letterSpacing: 8,
          }),
          textLayer('설명', '계절별 니치 향수 리뷰 · 레이어링 가이드', 700, 786, 1160, 42, {
            ...f('AM_MaruBuri_Regular', '마루부리 Regular'),
            fontSize: 26,
            color: '#5C4738',
            align: 'center',
          }),
        ]
      ),
  },
  {
    id: 'beauty-color-palette',
    category: '뷰티 · 패션',
    name: '퍼스널 컬러 · 스와치 보드',
    description: '아이보리 배경 + 5색 코스메틱 스와치 바, 깔끔한 매거진',
    create: () =>
      makeDoc(
        '퍼스널 컬러 스와치',
        { mode: 'solid', color1: '#FAF9F6', color2: '#FAF9F6', gradientAngle: 90 },
        [
          rectLayer('스와치 1', 1520, 540, 82, 360, '#E8B4B8', 41),
          rectLayer('스와치 2', 1618, 540, 82, 360, '#D48C70', 41),
          rectLayer('스와치 3', 1716, 540, 82, 360, '#A45C40', 41),
          rectLayer('스와치 4', 1814, 540, 82, 360, '#8FA69A', 41),
          rectLayer('스와치 5', 1912, 540, 82, 360, '#3D405B', 41),
          textLayer('라벨', 'PERSONAL COLOR  ·  STYLING', 560, 588, 900, 36, {
            ...f('AM_SUIT_Regular', '수트 (SUIT)'),
            fontSize: 22,
            color: '#A45C40',
            letterSpacing: 5,
          }),
          textLayer('채널명', '나만의 컬러 랩', 556, 642, 920, 118, {
            ...f('AM_BookkGothic_Bold', '부크크 고딕 B'),
            fontSize: 94,
            color: '#1F2937',
          }),
          textLayer('설명', '웜톤 · 쿨톤 진단 · 체형별 코디 & 메이크업 제안', 560, 778, 900, 46, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#4B5563',
          }),
        ]
      ),
  },
  {
    id: 'beauty-runway-red',
    category: '뷰티 · 패션',
    name: '런웨이 · 크림슨 에디토리얼',
    description: '강렬한 크림슨 레드 + 화이트 하이패션 타이포그래피',
    create: () =>
      makeDoc(
        '런웨이 크림슨',
        { mode: 'gradient', color1: '#7F1D1D', color2: '#991B1B', gradientAngle: 135 },
        [
          rectLayer('상단 얇은 선', 560, 548, 1440, 2, 'rgba(255,255,255,0.65)', 1),
          rectLayer('하단 얇은 선', 560, 890, 1440, 2, 'rgba(255,255,255,0.65)', 1),
          textLayer('호수', 'VOL. 08   ·   FASHION & EDITORIAL', 640, 578, 1280, 36, {
            ...f('AM_SUIT_Regular', '수트 (SUIT)'),
            fontSize: 22,
            color: '#FECACA',
            align: 'center',
            letterSpacing: 8,
          }),
          textLayer('채널명', 'VELVET RUNWAY', 600, 636, 1360, 128, {
            ...f('AM_BookkMyungjo_Bold', '부크크 명조 B'),
            fontSize: 108,
            color: '#FFFFFF',
            align: 'center',
            letterSpacing: 10,
          }),
          textLayer('설명', '시즌 트렌드 분석 · 하이패션 리뷰 · 룩북 필름', 640, 790, 1280, 44, {
            ...f('AM_MaruBuri_Regular', '마루부리 Regular'),
            fontSize: 26,
            color: '#FEE2E2',
            align: 'center',
          }),
        ]
      ),
  },

  // === 키즈 · 육아 (+4) ===
  {
    id: 'kids-space-rocket',
    category: '키즈 · 육아',
    name: '우주 탐험 · 로켓 놀이터',
    description: '별빛 네이비 우주 + 귀여운 로켓 & 토성 일러스트, 잘난체',
    create: () =>
      makeDoc(
        '우주 로켓 놀이터',
        { mode: 'gradient', color1: '#0F172A', color2: '#1E3A8A', gradientAngle: 140 },
        [
          svgLayer(
            '로켓 & 토성 일러스트',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<circle cx="660" cy="700" r="82" fill="#F59E0B"/>
             <ellipse cx="660" cy="700" rx="135" ry="30" fill="none" stroke="#FDE047" stroke-width="10" transform="rotate(-18 660 700)"/>
             <g transform="translate(1780,585) rotate(24)">
               <path d="M70,0 C110,45 110,120 110,165 L30,165 C30,120 30,45 70,0 Z" fill="#F8FAFC"/>
               <path d="M70,0 C90,22 100,45 104,64 L36,64 C40,45 50,22 70,0 Z" fill="#EF4444"/>
               <circle cx="70" cy="105" r="22" fill="#38BDF8" stroke="#1E3A8A" stroke-width="6"/>
               <polygon points="30,128 0,175 30,165" fill="#EF4444"/>
               <polygon points="110,128 140,175 110,165" fill="#EF4444"/>
               <polygon points="48,165 92,165 70,210" fill="#FACC15"/>
             </g>
             <circle cx="960" cy="560" r="6" fill="#FEF08A"/>
             <circle cx="1580" cy="580" r="8" fill="#FFFFFF"/>
             <circle cx="1640" cy="840" r="6" fill="#38BDF8"/>`,
            2560,
            1440
          ),
          textLayer('채널명', '우주 팡팡 과학놀이', 800, 624, 960, 124, {
            ...f('AM_Jalnan', '여기어때 잘난체'),
            fontSize: 94,
            color: '#FDE047',
            align: 'center',
            strokeEnabled: true,
            strokeColor: '#1E3A8A',
            strokeWidth: 8,
          }),
          textLayer('설명', '어린이 호기심 탐험 · 재미있는 우주와 과학 이야기', 800, 768, 960, 48, {
            ...f('AM_KOTRA_HOPE', '코트라 희망체'),
            fontSize: 34,
            color: '#E0F2FE',
            align: 'center',
          }),
        ]
      ),
  },
  {
    id: 'kids-blocks-play',
    category: '키즈 · 육아',
    name: '알록달록 · 블록 월드',
    description: '원색 컬러 블록 패턴 프레임 + 깔끔한 화이트 타이틀 보드',
    create: () =>
      makeDoc(
        '알록달록 블록 월드',
        { mode: 'solid', color1: '#EFF6FF', color2: '#EFF6FF', gradientAngle: 90 },
        [
          svgLayer(
            '컬러 블록 데코',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<rect x="520" y="520" width="120" height="72" rx="12" fill="#EF4444"/>
             <rect x="652" y="520" width="120" height="72" rx="12" fill="#FACC15"/>
             <rect x="1788" y="520" width="120" height="72" rx="12" fill="#22C55E"/>
             <rect x="1920" y="520" width="120" height="72" rx="12" fill="#3B82F6"/>
             <rect x="520" y="848" width="140" height="72" rx="12" fill="#3B82F6"/>
             <rect x="1900" y="848" width="140" height="72" rx="12" fill="#F97316"/>`,
            2560,
            1440
          ),
          rectLayer('화이트 중앙 보드', 640, 568, 1280, 304, '#FFFFFF', 32, '#2563EB', 8),
          textLayer('채널명', '뚝딱뚝딱 블록 놀이터', 680, 622, 1200, 122, {
            ...f('AM_BMKkubulimTTF', '배민 꾸불림체'),
            fontSize: 96,
            color: '#1D4ED8',
            align: 'center',
          }),
          textLayer('설명', '창의력 쑥쑥! 장난감 리뷰 · 블록 조립 · 역할놀이', 680, 766, 1200, 48, {
            ...f('AM_Cafe24DongdongLight', '카페24 동동'),
            fontSize: 32,
            color: '#475569',
            align: 'center',
          }),
        ]
      ),
  },
  {
    id: 'kids-nature-forest',
    category: '키즈 · 육아',
    name: '숲속 유치원 · 동화 일러스트',
    description: '파스텔 민트 하늘 + 귀여운 소나무 숲과 햇님, 온글잎 의연체',
    create: () =>
      makeDoc(
        '숲속 동화 유치원',
        { mode: 'gradient', color1: '#E0F2FE', color2: '#DCFCE7', gradientAngle: 180 },
        [
          svgLayer(
            '소나무 & 햇님 일러스트',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<circle cx="620" cy="595" r="56" fill="#FDE047"/>
             <polygon points="560,895 620,760 680,895" fill="#22C55E"/>
             <polygon points="650,895 700,790 750,895" fill="#16A34A"/>
             <polygon points="1840,895 1900,750 1960,895" fill="#22C55E"/>
             <polygon points="1930,895 1985,785 2040,895" fill="#15803D"/>`,
            2560,
            1440
          ),
          textLayer('채널명', '초록숲 어린이 동요', 740, 620, 1080, 126, {
            ...f('AM_OwnglyphEuiyeon', '온글잎 의연체'),
            fontSize: 108,
            color: '#166534',
            align: 'center',
          }),
          textLayer('설명', '자연 체험 · 신나는 동요 · 유아 한글놀이', 740, 764, 1080, 48, {
            ...f('AM_KOTRA_HOPE', '코트라 희망체'),
            fontSize: 36,
            color: '#0369A1',
            align: 'center',
          }),
        ]
      ),
  },
  {
    id: 'kids-baby-album',
    category: '키즈 · 육아',
    name: '첫돌 · 파스텔 베이비 앨범',
    description: '블러쉬 핑크/아이보리 라운드 프레임 + 리본 포인트',
    create: () =>
      makeDoc(
        '파스텔 베이비 앨범',
        { mode: 'gradient', color1: '#FFF1F2', color2: '#FEF3C7', gradientAngle: 135 },
        [
          rectLayer('베이비 앨범 카드', 640, 550, 1280, 340, '#FFFFFF', 40, '#FDA4AF', 6),
          rectLayer('안쪽 얇은 테두리', 662, 572, 1236, 296, 'transparent', 28, '#FECDD3', 2, true),
          textLayer('라벨', 'OUR LITTLE MIRACLE  ·  BABY LOG', 700, 600, 1160, 36, {
            ...f('AM_Cafe24Danjunghae', '카페24 단정해'),
            fontSize: 24,
            color: '#E11D48',
            align: 'center',
            letterSpacing: 4,
          }),
          textLayer('채널명', '아기 천사의 성장일기', 700, 650, 1160, 116, {
            ...f('AM_Ongeulip_Meetme', '온글잎 밑미'),
            fontSize: 100,
            color: '#881337',
            align: 'center',
          }),
          textLayer('설명', '신생아 케어 · 월령별 이유식 · 육아템 솔직 후기', 700, 784, 1160, 46, {
            ...f('AM_Cafe24DongdongLight', '카페24 동동'),
            fontSize: 30,
            color: '#9F1239',
            align: 'center',
          }),
        ]
      ),
  },
];
