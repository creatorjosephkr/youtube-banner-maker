import { CANVAS_HEIGHT, CANVAS_WIDTH } from '../../types/editor';
import type { StarterTemplate } from '../starterTemplates';
import { circleLayer, f, makeDoc, rectLayer, svgLayer, textLayer } from './helpers';

// +12 templates: 브이로그·일상 (+3), 반려동물·일상 (+3), 뷰티·패션 (+3), 키즈·육아 (+3)
export const LIFESTYLE_AND_CULTURE_TEMPLATES: StarterTemplate[] = [
  // === 브이로그 · 일상 (+3 -> total 4) ===
  {
    id: 'vlog-film-strip',
    category: '브이로그 · 일상',
    name: '35mm 필름 스트립 기록',
    description: '블랙 필름 퍼포레이션 테두리, 영월체 감성 타이틀',
    create: () =>
      makeDoc(
        '필름 스트립 브이로그',
        { mode: 'solid', color1: '#151518', color2: '#151518', gradientAngle: 90 },
        [
          svgLayer(
            '35mm 필름 퍼포레이션',
            0,
            490,
            CANVAS_WIDTH,
            460,
            `<rect x="0" y="0" width="2560" height="460" fill="#0A0A0C"/>
             ${Array.from({ length: 28 }, (_, i) => {
               const x = i * 92 + 12;
               return `<rect x="${x}" y="18" width="54" height="32" rx="6" fill="#2A2A32"/><rect x="${x}" y="410" width="54" height="32" rx="6" fill="#2A2A32"/>`;
             }).join('')}
             <rect x="520" y="72" width="460" height="316" fill="#2B2723"/>
             <rect x="1050" y="72" width="460" height="316" fill="#322C26"/>
             <rect x="1580" y="72" width="460" height="316" fill="#2B2723"/>`,
            2560,
            460
          ),
          textLayer('프레임 번호', 'FRAME 24A  ·  FILM LOG', 560, 588, 420, 34, { ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'), fontSize: 20, color: '#F59E0B', letterSpacing: 2 }),
          textLayer('채널명', '필름에 담은 계절', 640, 650, 1280, 118, { ...f('AM_YeongwolTTF', '영월체'), fontSize: 96, color: '#FFFBEB', align: 'center', shadowEnabled: true }),
          textLayer('서브', '일상 스냅 · 산책 · 카페 기록  매주 일요일', 640, 782, 1280, 44, { ...f('AM_GowunBatang_Regular', '고운바탕'), fontSize: 26, color: '#E5D5BA', align: 'center' }),
        ]
      ),
  },
  {
    id: 'vlog-minimal-mono',
    category: '브이로그 · 일상',
    name: '화이트 모노 미니멀',
    description: '극단적 여백과 얇은 가로선, 고운바탕 + 수트',
    create: () =>
      makeDoc(
        '화이트 모노 브이로그',
        { mode: 'solid', color1: '#FFFFFF', color2: '#FFFFFF', gradientAngle: 90 },
        [
          rectLayer('상단 얇은 선', 980, 595, 600, 2, '#18181B', 1),
          rectLayer('하단 얇은 선', 980, 845, 600, 2, '#18181B', 1),
          textLayer('채널명', '조용한 일상', 680, 646, 1200, 108, { ...f('AM_GowunBatang_Regular', '고운바탕'), fontSize: 88, color: '#18181B', letterSpacing: 16, align: 'center' }),
          textLayer('서브', 'MINIMAL LIFE  ·  HOME  ·  CAFE', 680, 768, 1200, 40, { ...f('AM_SUIT_Regular', '수트 (SUIT)'), fontSize: 22, color: '#71717A', letterSpacing: 8, align: 'center' }),
        ]
      ),
  },
  {
    id: 'vlog-pastel-sky',
    category: '브이로그 · 일상',
    name: '스카이 다이어리 노트',
    description: '하늘색 메모지+마스킹 테이프, 그리운 경찰감성체',
    create: () =>
      makeDoc(
        '스카이 다이어리',
        { mode: 'gradient', color1: '#DBEAFE', color2: '#EDE9FE', gradientAngle: 120 },
        [
          rectLayer('노트 카드', 660, 560, 1240, 320, '#FFFFFF', 14, '#93C5FD', 3),
          rectLayer('마스킹 테이프 좌', 620, 536, 160, 42, 'rgba(253,224,71,0.82)', 4, '#FFFFFF', 0, false, -14),
          rectLayer('마스킹 테이프 우', 1780, 536, 160, 42, 'rgba(249,168,212,0.82)', 4, '#FFFFFF', 0, false, 14),
          textLayer('채널명', '오늘을 적는 하루로그', 700, 622, 1160, 118, { ...f('AM_Griun_PolSensibility_Rg', '그리운 경찰감성체'), fontSize: 92, color: '#1E3A8A', align: 'center' }),
          textLayer('서브', '소소한 기록 · 다이어리 꾸미기 · 자취 브이로그', 700, 766, 1160, 46, { ...f('AM_Cafe24DongdongLight', '카페24 동동'), fontSize: 30, color: '#475569', align: 'center' }),
        ]
      ),
  },

  // === 반려동물 · 일상 (+3 -> total 4) ===
  {
    id: 'pet-cat-midnight',
    category: '반려동물 · 일상',
    name: '고양이 밤산책 · 네이비',
    description: '달/별 그래픽과 둥근 크림 카드, 온글잎 밑미',
    create: () =>
      makeDoc(
        '고양이 밤산책',
        { mode: 'gradient', color1: '#1E293B', color2: '#334155', gradientAngle: 150 },
        [
          svgLayer(
            '초승달 & 별자리',
            560,
            528,
            1440,
            384,
            `<circle cx="150" cy="180" r="88" fill="#FDE68A"/>
             <circle cx="185" cy="158" r="76" fill="#233043"/>
             <circle cx="1290" cy="95" r="8" fill="#FEF08A"/>
             <circle cx="1350" cy="175" r="5" fill="#FEF08A"/>
             <circle cx="1230" cy="240" r="6" fill="#FEF08A"/>`,
            1440,
            384
          ),
          textLayer('채널명', '달밤의 냥집사', 780, 610, 1020, 128, { ...f('AM_Ongeulip_Meetme', '온글잎 밑미'), fontSize: 112, color: '#FEF3C7', align: 'left' }),
          textLayer('설명', '치즈태비 & 고등어냥의 좌충우돌 힐링 일기', 786, 756, 1020, 48, { ...f('AM_Cafe24Danjunghae', '카페24 단정해'), fontSize: 30, color: '#CBD5E1', align: 'left' }),
        ]
      ),
  },
  {
    id: 'pet-dog-park',
    category: '반려동물 · 일상',
    name: '강아지 피크닉 카드',
    description: '민트/그린 잔디 언덕, 뼈다귀 태그, 코트라 희망체',
    create: () =>
      makeDoc(
        '강아지 피크닉',
        { mode: 'gradient', color1: '#ECFEFF', color2: '#DCFCE7', gradientAngle: 180 },
        [
          svgLayer(
            '잔디 언덕',
            0,
            820,
            CANVAS_WIDTH,
            620,
            `<path d="M0,100 Q640,0 1280,100 T2560,100 V620 H0 Z" fill="#4ADE80" opacity="0.55"/>`,
            2560,
            620
          ),
          rectLayer('화이트 라운드 배지', 680, 560, 1200, 290, 'rgba(255,255,255,0.92)', 32, '#16A34A', 5),
          textLayer('채널명', '꼬리 흔드는 산책일기', 720, 612, 1120, 118, { ...f('AM_KOTRA_HOPE', '코트라 희망체'), fontSize: 96, color: '#15803D', align: 'center' }),
          textLayer('설명', '강아지 훈련 · 간식 리뷰 · 주말 애견카페 투어', 720, 748, 1120, 48, { ...f('AM_OwnglyphEuiyeon', '온글잎 의연체'), fontSize: 34, color: '#166534', align: 'center' }),
        ]
      ),
  },
  {
    id: 'pet-photo-split',
    category: '반려동물 · 일상',
    name: '우측 반려동물 프레임 분할',
    description: '따뜻한 옐로우 좌측 소개 + 우측 둥근 사진 카드',
    create: () =>
      makeDoc(
        '반려동물 프레임 분할',
        { mode: 'solid', color1: '#FFFBEB', color2: '#FFFBEB', gradientAngle: 90 },
        [
          rectLayer('우측 사진 프레임 (교체 가능)', 1520, 535, 480, 370, '#FDE68A', 32, '#F59E0B', 6),
          textLayer('사진 안내', '반려동물\n대표 사진', 1560, 666, 400, 108, { ...f('AM_Cafe24DongdongLight', '카페24 동동'), fontSize: 34, color: '#92400E', align: 'center', lineHeight: 1.35 }),
          textLayer('라벨', 'PET  &  FAMILY VLOG', 575, 586, 860, 36, { ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'), fontSize: 22, color: '#D97706', letterSpacing: 4 }),
          textLayer('채널명', '우리집 막내 몽이', 570, 636, 900, 118, { ...f('AM_BMKkubulimTTF', '배민 꾸불림체'), fontSize: 92, color: '#78350F' }),
          textLayer('일정', '매주 화 · 목 · 토  귀여움 충전 타임!', 575, 774, 860, 46, { ...f('AM_Cafe24DongdongLight', '카페24 동동'), fontSize: 30, color: '#92400E' }),
        ]
      ),
  },

  // === 뷰티 · 패션 (+3 -> total 4) ===
  {
    id: 'beauty-atelier-noir',
    category: '뷰티 · 패션',
    name: '시크 블랙 · 럭셔리 패션',
    description: '매트 블랙 + 샴페인 골드 세리프, 마루부리 Regular',
    create: () =>
      makeDoc(
        '럭셔리 패션 노와르',
        { mode: 'solid', color1: '#0C0B0B', color2: '#0C0B0B', gradientAngle: 90 },
        [
          rectLayer('골드 세로 라인', 1280, 540, 2, 360, 'rgba(232,208,169,0.55)', 1),
          textLayer('브랜드명', 'ATELIER\nNOIR', 620, 606, 600, 224, { ...f('AM_MaruBuri_Bold', '마루부리 Bold'), fontSize: 84, color: '#F5EBDC', align: 'right', letterSpacing: 8, lineHeight: 1.2 }),
          textLayer('소개', '패션 하울 · 코디 제안\n향수 · 스킨케어 큐레이션', 1340, 650, 640, 116, { ...f('AM_MaruBuri_Regular', '마루부리 Regular'), fontSize: 32, color: '#E8D0A9', lineHeight: 1.6 }),
          textLayer('일정', 'NEW FILM EVERY FRIDAY', 1340, 782, 600, 34, { ...f('AM_SUIT_Regular', '수트 (SUIT)'), fontSize: 20, color: '#A1A1AA', letterSpacing: 5 }),
        ]
      ),
  },
  {
    id: 'beauty-skincare-sage',
    category: '뷰티 · 패션',
    name: '클린 스킨케어 · 세이지',
    description: '보태니컬 세이지 그린/아이보리, 고운바탕 여백 미학',
    create: () =>
      makeDoc(
        '클린 스킨케어',
        { mode: 'gradient', color1: '#F1F5F0', color2: '#DCE5DA', gradientAngle: 135 },
        [
          circleLayer('보태니컬 원형', 1760, 500, 440, 'rgba(132,165,134,0.22)'),
          textLayer('키커', 'CLEAN BEAUTY  ·  SKINCARE ROUTINE', 580, 588, 920, 36, { ...f('AM_SUIT_Regular', '수트 (SUIT)'), fontSize: 22, color: '#4A6B4C', letterSpacing: 5 }),
          textLayer('채널명', '맑은 피부 연구소', 576, 642, 1020, 114, { ...f('AM_GowunBatang_Regular', '고운바탕'), fontSize: 88, color: '#243326' }),
          rectLayer('포인트 선', 580, 774, 180, 3, '#4A6B4C', 2),
          textLayer('부제', '성분 분석부터 데일리 스킨케어 루틴까지', 580, 798, 960, 44, { ...f('AM_SUIT_Regular', '수트 (SUIT)'), fontSize: 26, color: '#3F5241' }),
        ]
      ),
  },
  {
    id: 'beauty-street-look',
    category: '뷰티 · 패션',
    name: '스트리트 룩북 · 매거진 표지',
    description: '오렌지 포인트 스트라이프 + 볼드 세로 배치, 부크크 고딕 B',
    create: () =>
      makeDoc(
        '스트리트 룩북',
        { mode: 'solid', color1: '#18181B', color2: '#18181B', gradientAngle: 90 },
        [
          rectLayer('우측 오렌지 슬래브', 1720, 0, 840, CANVAS_HEIGHT, '#EA580C', 0),
          textLayer('이슈 번호', 'ISSUE 2026 / SEASON LOOKBOOK', 575, 578, 960, 36, { ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'), fontSize: 22, color: '#FB923C', letterSpacing: 4 }),
          textLayer('채널명', 'STREET\nARCHIVE', 570, 628, 1020, 210, { ...f('AM_BookkGothic_Bold', '부크크 고딕 B'), fontSize: 96, color: '#FFFFFF', lineHeight: 1.08 }),
          textLayer('오른쪽 포인트', 'OOTD\nDAILY\nSTYLE', 1770, 608, 240, 224, { ...f('AM_Jalnan', '여기어때 잘난체'), fontSize: 54, color: '#18181B', lineHeight: 1.3 }),
        ]
      ),
  },

  // === 키즈 · 육아 (+3 -> total 4) ===
  {
    id: 'kids-crayon-note',
    category: '키즈 · 육아',
    name: '크레파스 스케치북',
    description: '줄 공책 배경과 컬러 스티커, 배민 꾸불림체',
    create: () =>
      makeDoc(
        '크레파스 스케치북',
        { mode: 'solid', color1: '#FFFDF7', color2: '#FFFDF7', gradientAngle: 90 },
        [
          svgLayer(
            '노트 가로줄 & 스프링',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<g stroke="rgba(147,197,253,0.45)" stroke-width="2">
               ${Array.from({ length: 18 }, (_, i) => `<line x1="0" y1="${i * 80 + 40}" x2="2560" y2="${i * 80 + 40}"/>`).join('')}
             </g>
             <circle cx="620" cy="610" r="32" fill="#FB7185"/>
             <circle cx="1940" cy="820" r="36" fill="#FBBF24"/>`,
            2560,
            1440
          ),
          textLayer('채널명', '신나는 그림놀이 시간', 680, 620, 1200, 124, { ...f('AM_BMKkubulimTTF', '배민 꾸불림체'), fontSize: 96, color: '#2563EB', align: 'center' }),
          textLayer('설명', '유아 미술 · 색종이 접기 · 만들기 튜토리얼', 700, 766, 1160, 50, { ...f('AM_KOTRA_HOPE', '코트라 희망체'), fontSize: 36, color: '#EA580C', align: 'center' }),
        ]
      ),
  },
  {
    id: 'kids-parenting-warm',
    category: '키즈 · 육아',
    name: '따뜻한 육아 상담 노트',
    description: '피치/베이지 라운드 분할, 카페24 단정해',
    create: () =>
      makeDoc(
        '따뜻한 육아 노트',
        { mode: 'gradient', color1: '#FFF7ED', color2: '#FFEDD5', gradientAngle: 120 },
        [
          rectLayer('중앙 프레임', 600, 560, 1360, 320, '#FFFFFF', 28, '#FDBA74', 5),
          textLayer('태그', 'PARENTING  ·  BABY TIPS', 640, 594, 1280, 38, { ...f('AM_Cafe24Danjunghae', '카페24 단정해'), fontSize: 24, color: '#EA580C', align: 'center', letterSpacing: 4 }),
          textLayer('채널명', '함께 크는 엄마아빠', 640, 646, 1280, 114, { ...f('AM_Cafe24Danjunghae', '카페24 단정해'), fontSize: 88, color: '#7C2D12', align: 'center' }),
          textLayer('설명', '육아 정보 · 이유식 · 아이와 함께하는 주말 나들이', 640, 782, 1280, 44, { ...f('AM_SUIT_Regular', '수트 (SUIT)'), fontSize: 28, color: '#9A3412', align: 'center' }),
        ]
      ),
  },
  {
    id: 'kids-bedtime-stars',
    category: '키즈 · 육아',
    name: '잘자요 동화 밤하늘',
    description: '인디고 밤하늘과 별 데코, 온글잎 밑미',
    create: () =>
      makeDoc(
        '밤하늘 동화책',
        { mode: 'gradient', color1: '#1E1B4B', color2: '#312E81', gradientAngle: 180 },
        [
          svgLayer(
            '별빛 & 달',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<circle cx="640" cy="650" r="64" fill="#FDE047"/>
             <circle cx="668" cy="632" r="56" fill="#232056"/>
             <circle cx="1880" cy="610" r="10" fill="#FEF08A"/>
             <circle cx="1950" cy="700" r="7" fill="#FFFFFF"/>
             <circle cx="1820" cy="780" r="8" fill="#FDE047"/>`,
            2560,
            1440
          ),
          textLayer('채널명', '별빛 자장가 동화', 760, 616, 1100, 128, { ...f('AM_Ongeulip_Meetme', '온글잎 밑미'), fontSize: 110, color: '#FEF9C3', align: 'center' }),
          textLayer('설명', '잠자리 전 들려주는 따뜻한 창작 동화와 오디오북', 760, 764, 1100, 48, { ...f('AM_OwnglyphEuiyeon', '온글잎 의연체'), fontSize: 34, color: '#E0E7FF', align: 'center' }),
        ]
      ),
  },
];
