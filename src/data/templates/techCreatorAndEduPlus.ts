import { CANVAS_HEIGHT, CANVAS_WIDTH } from '../../types/editor';
import type { StarterTemplate } from '../starterTemplates';
import { circleLayer, f, makeDoc, rectLayer, svgLayer, textLayer } from './helpers';

// +8 templates: 테크 · IT (+4 일반 크리에이터용), 교육 · 강의 (+2 영상 제작/편집, +1 생성형 AI 영상, +1 바이브 코딩)
export const TECH_CREATOR_AND_EDU_PLUS_TEMPLATES: StarterTemplate[] = [
  // === 테크 · IT (+4) ===
  {
    id: 'tech-creator-unboxing',
    category: '테크 · IT',
    name: '크리에이터 · 언박싱 스튜디오',
    description: '코랄·시안 스튜디오 림라이트, 좌측 볼드 타이틀 + 우측 리뷰 뱃지',
    create: () =>
      makeDoc(
        '테크 언박싱 스튜디오',
        { mode: 'gradient', color1: '#0D1017', color2: '#1B2230', gradientAngle: 125 },
        [
          svgLayer(
            '스튜디오 림라이트 & 프레임',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<defs>
               <radialGradient id="tu1" cx="22%" cy="48%" r="36%">
                 <stop offset="0%" stop-color="rgba(255,107,61,0.28)"/>
                 <stop offset="100%" stop-color="rgba(255,107,61,0)"/>
               </radialGradient>
               <radialGradient id="tu2" cx="82%" cy="52%" r="38%">
                 <stop offset="0%" stop-color="rgba(45,212,191,0.24)"/>
                 <stop offset="100%" stop-color="rgba(45,212,191,0)"/>
               </radialGradient>
             </defs>
             <rect width="2560" height="1440" fill="url(#tu1)"/>
             <rect width="2560" height="1440" fill="url(#tu2)"/>
             <line x1="0" y1="508" x2="2560" y2="508" stroke="rgba(255,255,255,0.12)" stroke-width="2"/>
             <line x1="0" y1="932" x2="2560" y2="932" stroke="rgba(255,255,255,0.12)" stroke-width="2"/>`,
            2560,
            1440
          ),
          rectLayer('코랄 포인트 바', 560, 588, 10, 260, '#FF6B3D', 5),
          textLayer('상단 태그', 'UNBOXING  ·  GEAR  ·  HONEST REVIEW', 596, 580, 900, 38, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 23,
            color: '#FF8C66',
            letterSpacing: 4,
          }),
          textLayer('채널명', '테크 언박싱 랩', 592, 634, 920, 124, {
            ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'),
            fontSize: 102,
            color: '#FFFFFF',
            shadowEnabled: true,
          }),
          textLayer('서브 설명', '신제품 개봉기부터 2주 실사용 꿀팁까지 솔직하게 리뷰합니다', 596, 774, 880, 50, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 29,
            color: '#D4DBE6',
          }),
          rectLayer('우측 크리에이터 카드', 1550, 578, 448, 284, 'rgba(15,20,30,0.82)', 24, 'rgba(45,212,191,0.45)', 3),
          textLayer('카드 뱃지', '● NEW VIDEO', 1590, 616, 200, 42, {
            ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'),
            fontSize: 20,
            color: '#FFFFFF',
            align: 'center',
            boxEnabled: true,
            boxColor: '#FF6B3D',
            boxPaddingX: 16,
            boxPaddingY: 6,
            boxRadius: 20,
          }),
          textLayer('업로드 주기', '매주 화 · 토 PM 7:00', 1590, 682, 370, 54, {
            ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'),
            fontSize: 34,
            color: '#FFFFFF',
          }),
          rectLayer('카드 구분선', 1590, 750, 368, 2, 'rgba(255,255,255,0.16)', 1),
          textLayer('협업 문의', '협업 · 리뷰 문의 : hello@creator.kr', 1590, 776, 368, 44, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 23,
            color: '#99F6E4',
          }),
        ]
      ),
  },
  {
    id: 'tech-creator-gear-list',
    category: '테크 · IT',
    name: '데스크 셋업 · 기어 쇼케이스',
    description: '밝은 티타늄 화이트 톤, 미니멀 그리드와 에디토리얼 레이아웃',
    create: () =>
      makeDoc(
        '데스크 셋업 쇼케이스',
        { mode: 'gradient', color1: '#F4F5F7', color2: '#E5E8EE', gradientAngle: 135 },
        [
          svgLayer(
            '미니멀 그리드',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<defs>
               <pattern id="dg1" width="64" height="64" patternUnits="userSpaceOnUse">
                 <path d="M64 0H0V64" fill="none" stroke="rgba(15,23,42,0.06)" stroke-width="1"/>
               </pattern>
             </defs>
             <rect width="2560" height="1440" fill="url(#dg1)"/>`,
            2560,
            1440
          ),
          rectLayer('좌측 화이트 카드', 540, 548, 940, 344, 'rgba(255,255,255,0.92)', 24, '#CBD5E1', 2),
          rectLayer('사진 프레임 (교체 가능)', 1520, 548, 480, 344, '#CBD5E1', 24, '#FFFFFF', 10),
          textLayer('상단 영문', 'DESK SETUP  ·  GADGET  ·  MINIMAL TECH', 592, 594, 836, 36, {
            ...f('AM_SUIT_Regular', '수트 (SUIT)'),
            fontSize: 21,
            color: '#475569',
            letterSpacing: 4,
          }),
          textLayer('채널명', '오늘의 데스크 셋업', 588, 646, 844, 114, {
            ...f('AM_BookkGothic_Bold', '부크크 고딕 B'),
            fontSize: 88,
            color: '#0F172A',
          }),
          rectLayer('강조 언더라인', 592, 774, 220, 6, '#2563EB', 3),
          textLayer('서브 설명', '작업 효율을 높이는 깔끔한 IT 기기 · 공간 인테리어', 592, 800, 836, 46, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 27,
            color: '#334155',
          }),
        ]
      ),
  },
  {
    id: 'tech-creator-app-tips',
    category: '테크 · IT',
    name: '앱 · AI 생산성 팁 카드',
    description: '코발트·인디고 글래스모피즘, 크리에이터 꿀팁 채널용',
    create: () =>
      makeDoc(
        '앱 AI 생산성 팁',
        { mode: 'gradient', color1: '#0A1638', color2: '#1D2B64', gradientAngle: 130 },
        [
          svgLayer(
            '글래스 글로우',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<defs>
               <radialGradient id="at1" cx="72%" cy="46%" r="36%">
                 <stop offset="0%" stop-color="rgba(56,189,248,0.34)"/>
                 <stop offset="100%" stop-color="rgba(56,189,248,0)"/>
               </radialGradient>
               <radialGradient id="at2" cx="28%" cy="60%" r="30%">
                 <stop offset="0%" stop-color="rgba(129,140,248,0.32)"/>
                 <stop offset="100%" stop-color="rgba(129,140,248,0)"/>
               </radialGradient>
             </defs>
             <rect width="2560" height="1440" fill="url(#at1)"/>
             <rect width="2560" height="1440" fill="url(#at2)"/>`,
            2560,
            1440
          ),
          rectLayer('중앙 글래스 보드', 540, 540, 1480, 360, 'rgba(255,255,255,0.09)', 32, 'rgba(186,230,253,0.35)', 2),
          textLayer('상단 칩', 'SMART APPS & AI WORKFLOW', 596, 588, 390, 46, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 21,
            color: '#0A1638',
            align: 'center',
            boxEnabled: true,
            boxColor: '#7DD3FC',
            boxPaddingX: 20,
            boxPaddingY: 8,
            boxRadius: 22,
          }),
          textLayer('채널명', '알아두면 쉬운 IT 꿀팁', 592, 654, 960, 114, {
            ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'),
            fontSize: 84,
            color: '#FFFFFF',
            shadowEnabled: true,
          }),
          textLayer('설명', '스마트폰 설정 · 업무 자동화 · AI 활용법 5분 정리', 596, 786, 940, 46, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#E0F2FE',
          }),
          rectLayer('우측 칩 1', 1590, 594, 370, 68, 'rgba(56,189,248,0.22)', 16, 'rgba(125,211,252,0.55)', 2),
          textLayer('칩 텍스트 1', '✓  아이폰 · 갤럭시 팁', 1620, 610, 310, 38, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 26,
            fontWeight: 700,
            color: '#FFFFFF',
          }),
          rectLayer('우측 칩 2', 1590, 684, 370, 68, 'rgba(129,140,248,0.24)', 16, 'rgba(165,180,252,0.55)', 2),
          textLayer('칩 텍스트 2', '✓  추천 앱 · 확장 프로그램', 1620, 700, 310, 38, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 26,
            fontWeight: 700,
            color: '#FFFFFF',
          }),
          rectLayer('우측 칩 3', 1590, 774, 370, 68, 'rgba(255,255,255,0.14)', 16, 'rgba(255,255,255,0.35)', 2),
          textLayer('칩 텍스트 3', '✓  매주 수 · 일 PM 6시', 1620, 790, 310, 38, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 26,
            fontWeight: 700,
            color: '#BAE6FD',
          }),
        ]
      ),
  },
  {
    id: 'tech-creator-compare',
    category: '테크 · IT',
    name: 'VS 제품 비교 · 실사용 리뷰',
    description: '앰버 vs 시안 듀얼 스포트라이트, 중앙 VS 엠블럼 포인트',
    create: () =>
      makeDoc(
        'VS 제품 비교 리뷰',
        { mode: 'gradient', color1: '#14151A', color2: '#0E1218', gradientAngle: 90 },
        [
          svgLayer(
            '듀얼 스플릿 사선',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<polygon points="0,0 1320,0 1240,1440 0,1440" fill="rgba(245,158,11,0.10)"/>
             <polygon points="1320,0 2560,0 2560,1440 1240,1440" fill="rgba(6,182,212,0.10)"/>
             <line x1="1320" y1="0" x2="1240" y2="1440" stroke="rgba(255,255,255,0.22)" stroke-width="4"/>`,
            2560,
            1440
          ),
          circleLayer('VS 원형 배지', 1205, 645, 150, '#111827', '#FFFFFF', 6),
          textLayer('VS 텍스트', 'VS', 1205, 678, 150, 84, {
            ...f('AM_Jalnan', '여기어때 잘난체'),
            fontSize: 66,
            color: '#FACC15',
            align: 'center',
          }),
          textLayer('좌측 라벨', 'BENCHMARK  ·  PROS & CONS', 540, 588, 620, 38, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 21,
            color: '#FBBF24',
            letterSpacing: 3,
            align: 'right',
          }),
          textLayer('좌측 타이틀', '스펙 비교', 540, 642, 620, 118, {
            ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'),
            fontSize: 94,
            color: '#FFFFFF',
            align: 'right',
            shadowEnabled: true,
          }),
          textLayer('좌측 설명', '숫자로 확인하는 성능 차이', 540, 774, 620, 44, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#FDE68A',
            align: 'right',
          }),
          textLayer('우측 라벨', 'REAL-WORLD TEST  ·  VERDICT', 1400, 588, 620, 38, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 21,
            color: '#22D3EE',
            letterSpacing: 3,
            align: 'left',
          }),
          textLayer('우측 타이틀', '실사용 리뷰', 1400, 642, 620, 118, {
            ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'),
            fontSize: 94,
            color: '#FFFFFF',
            align: 'left',
            shadowEnabled: true,
          }),
          textLayer('우측 설명', '구매 전 꼭 봐야 할 결론', 1400, 774, 620, 44, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#A5F3FC',
            align: 'left',
          }),
        ]
      ),
  },

  // === 교육 · 강의 (+4) ===
  {
    id: 'edu-video-edit-timeline',
    category: '교육 · 강의',
    name: '영상 편집 · 타임라인 마스터',
    description: 'NLE 편집기 멀티트랙 타임라인 UI + 플레이헤드 교육 배너',
    create: () =>
      makeDoc(
        '영상 편집 타임라인 클래스',
        { mode: 'gradient', color1: '#0E1018', color2: '#171C28', gradientAngle: 135 },
        [
          svgLayer(
            '편집 타임라인 트랙 그래픽',
            520,
            790,
            1520,
            122,
            `<rect x="0" y="0" width="1520" height="122" rx="14" fill="rgba(15,23,42,0.85)" stroke="rgba(148,163,184,0.28)" stroke-width="2"/>
             <rect x="24" y="18" width="290" height="24" rx="6" fill="#6366F1"/>
             <rect x="326" y="18" width="440" height="24" rx="6" fill="#8B5CF6"/>
             <rect x="778" y="18" width="380" height="24" rx="6" fill="#6366F1"/>
             <rect x="1170" y="18" width="326" height="24" rx="6" fill="#A78BFA"/>
             <rect x="24" y="50" width="520" height="22" rx="6" fill="#06B6D4"/>
             <rect x="558" y="50" width="410" height="22" rx="6" fill="#38BDF8"/>
             <rect x="980" y="50" width="516" height="22" rx="6" fill="#0EA5E9"/>
             <rect x="24" y="80" width="640" height="24" rx="6" fill="#10B981" opacity="0.88"/>
             <rect x="676" y="80" width="820" height="24" rx="6" fill="#34D399" opacity="0.85"/>
             <line x1="690" y1="-10" x2="690" y2="128" stroke="#F43F5E" stroke-width="4"/>
             <polygon points="678,-10 702,-10 690,8" fill="#F43F5E"/>`,
            1520,
            122
          ),
          textLayer('상단 뱃지', 'VIDEO EDITING TUTORIAL', 550, 548, 360, 44, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 21,
            color: '#FFFFFF',
            align: 'center',
            boxEnabled: true,
            boxColor: '#6366F1',
            boxPaddingX: 18,
            boxPaddingY: 7,
            boxRadius: 8,
          }),
          textLayer('채널명', '영상 편집 마스터 클래스', 548, 608, 1280, 114, {
            ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'),
            fontSize: 90,
            color: '#FFFFFF',
            shadowEnabled: true,
          }),
          textLayer('설명', '컷 편집 · 자막 모션 · 색보정 · 프리미어 & 다빈치 실전 강의', 552, 728, 1260, 46, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 29,
            color: '#CBD5E1',
          }),
          textLayer('커리큘럼 우측', '00:00:12:24  /  60FPS', 1640, 554, 390, 38, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 22,
            color: '#F43F5E',
            align: 'right',
            letterSpacing: 2,
          }),
        ]
      ),
  },
  {
    id: 'edu-video-prod-cinema',
    category: '교육 · 강의',
    name: '영상 제작 · 시네마틱 촬영 교실',
    description: '뷰파인더 브래킷 + REC 뱃지, 촬영·조명·구도 교육용',
    create: () =>
      makeDoc(
        '시네마틱 영상 제작 교실',
        { mode: 'gradient', color1: '#12100E', color2: '#231C16', gradientAngle: 120 },
        [
          svgLayer(
            '카메라 뷰파인더 프레임',
            530,
            532,
            1500,
            376,
            `<path d="M0 70V0H70M1430 0H1500V70M1500 306V376H1430M70 376H0V306" fill="none" stroke="rgba(251,191,36,0.85)" stroke-width="6"/>
             <line x1="750" y1="168" x2="750" y2="208" stroke="rgba(255,255,255,0.22)" stroke-width="2"/>
             <line x1="730" y1="188" x2="770" y2="188" stroke="rgba(255,255,255,0.22)" stroke-width="2"/>
             <circle cx="62" cy="52" r="10" fill="#EF4444"/>`,
            1500,
            376
          ),
          textLayer('REC 라벨', 'REC  ·  4K 24FPS  ·  FILMMAKING', 612, 566, 560, 38, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 22,
            color: '#FDE68A',
            letterSpacing: 3,
          }),
          textLayer('채널명', '시네마틱 영상 제작소', 586, 626, 1280, 120, {
            ...f('AM_BookkGothic_Bold', '부크크 고딕 B'),
            fontSize: 96,
            color: '#FFFFFF',
            shadowEnabled: true,
          }),
          rectLayer('골드 구분선', 590, 766, 360, 4, '#F59E0B', 2),
          textLayer('설명', '카메라 구도 · 조명 세팅 · 스토리보드 · 유튜브 촬영 입문', 590, 790, 1200, 48, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 29,
            color: '#E7DDD2',
          }),
          textLayer('하단 우측 스펙', 'ISO 800   F1.8   1/50', 1560, 846, 420, 34, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 20,
            color: '#D6C7B2',
            align: 'right',
            letterSpacing: 3,
          }),
        ]
      ),
  },
  {
    id: 'edu-ai-video-studio',
    category: '교육 · 강의',
    name: '생성형 AI 영상 제작 클래스',
    description: '바이올렛·마젠타·시안 네온 글로우 + 프롬프트 창 UI 카드',
    create: () =>
      makeDoc(
        '생성형 AI 영상 제작 클래스',
        { mode: 'gradient', color1: '#0D0720', color2: '#1B1142', gradientAngle: 135 },
        [
          svgLayer(
            'AI 네온 글로우',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<defs>
               <radialGradient id="aiv1" cx="76%" cy="46%" r="36%">
                 <stop offset="0%" stop-color="rgba(217,70,239,0.34)"/>
                 <stop offset="100%" stop-color="rgba(217,70,239,0)"/>
               </radialGradient>
               <radialGradient id="aiv2" cx="26%" cy="55%" r="34%">
                 <stop offset="0%" stop-color="rgba(34,211,238,0.28)"/>
                 <stop offset="100%" stop-color="rgba(34,211,238,0)"/>
               </radialGradient>
             </defs>
             <rect width="2560" height="1440" fill="url(#aiv1)"/>
             <rect width="2560" height="1440" fill="url(#aiv2)"/>`,
            2560,
            1440
          ),
          textLayer('상단 뱃지', 'GENERATIVE AI VIDEO CLASS', 560, 560, 410, 44, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 20,
            color: '#0D0720',
            align: 'center',
            boxEnabled: true,
            boxColor: '#E879F9',
            boxPaddingX: 18,
            boxPaddingY: 7,
            boxRadius: 20,
          }),
          textLayer('채널명', 'AI 영상 제작 스쿨', 556, 622, 920, 120, {
            ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'),
            fontSize: 96,
            color: '#FFFFFF',
            useGradient: true,
            gradientColorEnd: '#67E8F9',
            gradientAngle: 90,
            shadowEnabled: true,
          }),
          textLayer('설명', '프롬프트 연출부터 AI 숏폼 · 광고 · 스토리 영상 제작까지', 560, 756, 920, 48, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 29,
            color: '#E2E8F0',
          }),
          rectLayer('프롬프트 UI 카드', 1500, 566, 500, 296, 'rgba(15,10,36,0.84)', 24, 'rgba(232,121,249,0.55)', 3),
          textLayer('프롬프트 헤더', '✦  PROMPT → VIDEO', 1538, 602, 424, 34, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 21,
            color: '#67E8F9',
            letterSpacing: 3,
          }),
          rectLayer('프롬프트 입력 박스', 1538, 654, 424, 96, 'rgba(255,255,255,0.08)', 14, 'rgba(103,232,249,0.35)', 2),
          textLayer('프롬프트 예시', '“Cinematic neon city shot,\nsmooth drone camera...”', 1560, 672, 380, 64, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 22,
            color: '#F5D0FE',
            lineHeight: 1.35,
          }),
          rectLayer('생성 버튼 바', 1538, 774, 424, 52, '#A855F7', 12),
          textLayer('생성 버튼 텍스트', 'Generate AI Video  ▶', 1538, 782, 424, 36, {
            ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'),
            fontSize: 23,
            color: '#FFFFFF',
            align: 'center',
          }),
        ]
      ),
  },
  {
    id: 'edu-vibe-coding-flow',
    category: '교육 · 강의',
    name: '바이브 코딩 · AI 개발 워크숍',
    description: '다크 에메랄드·바이올렛, 대화형 프롬프트-투-코드 카드 UI',
    create: () =>
      makeDoc(
        '바이브 코딩 워크숍',
        { mode: 'gradient', color1: '#0B1214', color2: '#161B26', gradientAngle: 135 },
        [
          svgLayer(
            '에메랄드 & 바이올렛 글로우',
            0,
            0,
            CANVAS_WIDTH,
            CANVAS_HEIGHT,
            `<defs>
               <radialGradient id="vc1" cx="25%" cy="45%" r="34%">
                 <stop offset="0%" stop-color="rgba(52,211,153,0.26)"/>
                 <stop offset="100%" stop-color="rgba(52,211,153,0)"/>
               </radialGradient>
               <radialGradient id="vc2" cx="80%" cy="55%" r="36%">
                 <stop offset="0%" stop-color="rgba(167,139,250,0.26)"/>
                 <stop offset="100%" stop-color="rgba(167,139,250,0)"/>
               </radialGradient>
             </defs>
             <rect width="2560" height="1440" fill="url(#vc1)"/>
             <rect width="2560" height="1440" fill="url(#vc2)"/>`,
            2560,
            1440
          ),
          textLayer('상단 뱃지', 'VIBE CODING  ·  PROMPT TO APP', 560, 560, 440, 44, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 20,
            color: '#0B1214',
            align: 'center',
            boxEnabled: true,
            boxColor: '#34D399',
            boxPaddingX: 18,
            boxPaddingY: 7,
            boxRadius: 20,
          }),
          textLayer('채널명', '바이브 코딩 연구소', 556, 622, 920, 120, {
            ...f('AM_GmarketSansTTFBold', 'G마켓 산스 B'),
            fontSize: 94,
            color: '#FFFFFF',
            shadowEnabled: true,
          }),
          textLayer('설명', '자연어로 아이디어를 앱과 웹사이트로 바로 만드는 실전 교육', 560, 758, 920, 48, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 28,
            color: '#D1FAE5',
          }),
          rectLayer('에디터 플로우 카드', 1500, 560, 500, 308, 'rgba(11,17,22,0.88)', 22, 'rgba(52,211,153,0.5)', 3),
          rectLayer('타이틀바', 1500, 560, 500, 48, '#1E293B', 22),
          circleLayer('도트1', 1528, 576, 14, '#EF4444'),
          circleLayer('도트2', 1552, 576, 14, '#F59E0B'),
          circleLayer('도트3', 1576, 576, 14, '#10B981'),
          textLayer('탭 이름', 'vibe-app.prompt', 1608, 569, 260, 30, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 19,
            color: '#CBD5E1',
          }),
          textLayer('스텝 1', '1.  아이디어를 말로 설명', 1538, 636, 424, 42, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 26,
            fontWeight: 700,
            color: '#A7F3D0',
          }),
          textLayer('스텝 2', '2.  AI가 코드·UI 즉시 생성', 1538, 700, 424, 42, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 26,
            fontWeight: 700,
            color: '#C4B5FD',
          }),
          textLayer('스텝 3', '3.  바로 실행 & 서비스 배포', 1538, 764, 424, 42, {
            ...f('AM_PretendardVariable', '프리텐다드'),
            fontSize: 26,
            fontWeight: 700,
            color: '#FFFFFF',
          }),
          textLayer('하단 프롬프트', '>_ Ready to build anything', 1538, 822, 424, 30, {
            ...f('AM_Paperlogy_5Medium', '페이퍼로지 M'),
            fontSize: 19,
            color: '#34D399',
          }),
        ]
      ),
  },
];
