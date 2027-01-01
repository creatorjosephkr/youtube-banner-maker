export interface BiText {
  ko: string;
  en: string;
}

export type GuideImageKey =
  | 'step-1'
  | 'step-2'
  | 'step-3'
  | 'step-4'
  | 'step-5'
  | 'step-6';

export interface GuideStep {
  title: BiText;
  desc: BiText;
  image?: GuideImageKey;
  imageAlt?: BiText;
}

export interface GuideShortcut {
  keys: string[];
  desc: BiText;
}

export interface GuideCallout {
  kind: 'tip' | 'info' | 'warn';
  title: BiText;
  body: BiText;
}

export interface GuideSection {
  id: string;
  title: BiText;
  paragraphs?: BiText[];
  diagram?: 'workspace' | 'safe-zone';
  image?: GuideImageKey;
  imageCaption?: BiText;
  steps?: GuideStep[];
  bullets?: { label: BiText; desc: BiText }[];
  callout?: GuideCallout;
  shortcuts?: GuideShortcut[];
}

export interface GuideChapter {
  id: string;
  num: string;
  icon:
    | 'rocket'
    | 'shield'
    | 'palette'
    | 'type'
    | 'image'
    | 'pen'
    | 'layers'
    | 'download'
    | 'youtube';
  title: BiText;
  shortDesc: BiText;
  lead: BiText;
  sections: GuideSection[];
}

export interface WorkflowStepCard {
  num: string;
  chapterId: string;
  sectionId?: string;
  image: GuideImageKey;
  optional?: boolean;
  isTip?: boolean;
  title: BiText;
  desc: BiText;
}

export const BANNER_WORKFLOW_STEPS: WorkflowStepCard[] = [
  {
    num: '1',
    chapterId: 'background',
    sectionId: 'bg-types',
    image: 'step-1',
    title: { ko: '배경 설정', en: 'Set Background' },
    desc: {
      ko: '단색·그라데이션 편집기·샘플·내 이미지로 배너 바탕을 꾸밉니다.',
      en: 'Style the canvas with solid colors, gradients, samples, or photos.',
    },
  },
  {
    num: '2',
    chapterId: 'text-fonts',
    sectionId: 'text-add-edit',
    image: 'step-2',
    title: { ko: '글자 입력 및 설정', en: 'Add & Style Text' },
    desc: {
      ko: '채널명과 소개 문구를 넣고 폰트·다중 외곽선·원근 그림자를 조절합니다.',
      en: 'Add your channel name and customize fonts, strokes, and shadows.',
    },
  },
  {
    num: '3',
    chapterId: 'shapes-pen-brush',
    sectionId: 'shapes-clipart',
    image: 'step-3',
    optional: true,
    title: { ko: '도형과 클립으로 꾸미기', en: 'Shapes & Clipart' },
    desc: {
      ko: '도형·호·별·클립아트·브러시로 개성 있는 포인트를 더합니다.',
      en: 'Add shapes, arcs, stars, clipart, and brushes for extra flair.',
    },
  },
  {
    num: '4',
    chapterId: 'layers-align',
    sectionId: 'align-distribute',
    image: 'step-4',
    title: { ko: '전체적인 구성 다듬기', en: 'Refine Layout' },
    desc: {
      ko: '안전영역 안에서 그룹·정렬·스냅으로 위치와 여백의 균형을 맞춥니다.',
      en: 'Align positions, groups, and spacing inside the safe zone.',
    },
  },
  {
    num: '5',
    chapterId: 'preview-export',
    sectionId: 'export-tips',
    image: 'step-5',
    title: { ko: '배너 이미지 저장', en: 'Export Banner' },
    desc: {
      ko: '4개 기기 미리보기 확인 후 PNG·JPG(6MB 이하 최적화)로 저장합니다.',
      en: 'Preview across 4 devices and export as PNG or JPG (under 6MB).',
    },
  },
  {
    num: '6',
    chapterId: 'youtube-publish',
    sectionId: 'direct-publish',
    image: 'step-6',
    isTip: true,
    title: { ko: '내 채널에 직접 등록', en: 'Publish to Channel' },
    desc: {
      ko: '유튜브 계정을 연결하면 완성한 배너를 앱에서 바로 적용할 수 있습니다.',
      en: 'Connect your YouTube account to publish banners directly.',
    },
  },
];

export const GUIDE_CHAPTERS: GuideChapter[] = [
  {
    id: 'getting-started',
    num: '01',
    icon: 'rocket',
    title: { ko: '시작하기 & 화면 구성', en: 'Getting Started & Workspace' },
    shortDesc: {
      ko: '배너·프로필 탭, 템플릿 시작, 화면 구성, 프로젝트 저장·자동 저장',
      en: 'Banner/Profile tabs, templates, workspace layout & autosave',
    },
    lead: {
      ko: '아트마루(ArtMaru)는 유튜브 채널 배너(2560×1440)와 프로필 사진(800×800) 제작을 한 곳에서 처리하는 로컬 전용 데스크톱 편집기입니다. 화면 구성과 기본 작업 흐름을 먼저 익혀보세요.',
      en: 'ArtMaru is a local-only desktop editor built for both YouTube channel banners (2560×1440) and profile pictures (800×800). Learn the workspace layout and project workflow.',
    },
    sections: [
      {
        id: 'workspace-layout',
        title: { ko: '화면 구성 한눈에 보기', en: 'Workspace Overview' },
        paragraphs: [
          {
            ko: '아트마루는 상단 툴바, 좌측 도구 모음, 중앙 캔버스, 우측 인스펙터 & 레이어 패널의 4개 영역으로 구성됩니다. 네이티브 상단 메뉴(파일·편집·보기·도움말)에서도 모든 주요 기능을 실행할 수 있습니다.',
            en: 'ArtMaru is organized into four areas: Top Toolbar, Left Tool Rail, Center Canvas, and Right Inspector & Layers Panel. You can also access all major commands from the native menu bar.',
          },
        ],
        diagram: 'workspace',
      },
      {
        id: 'project-start',
        title: { ko: '새 프로젝트 (배너 / 프로필) & 예시 템플릿', en: 'New Project (Banner / Profile) & Templates' },
        steps: [
          {
            title: { ko: '시작 화면에서 작업 유형 선택', en: 'Choose Project Type on Start Screen' },
            desc: {
              ko: '앱을 실행하거나 [파일 > 새로 만들기]를 열면 [새 프로젝트: 배너], [새 프로젝트: 프로필], [템플릿으로 배너 만들기], [프로젝트 찾기]를 바로 선택할 수 있습니다.',
              en: 'From the Start Hub or [File > New], choose New Banner, New Profile, Banner from Template, or Browse Projects.',
            },
          },
          {
            title: { ko: '최근 프로젝트 배너 / 프로필 탭 관리', en: 'Recent Banner / Profile Tabs' },
            desc: {
              ko: '시작 화면과 프로젝트 관리 창에서 최근 작업을 [배너]와 [프로필] 탭으로 분리해 관리하고, 측면 미리보기와 확대 보기로 빠르게 찾을 수 있습니다.',
              en: 'Recent projects are organized into Banner and Profile tabs with side previews and quick zoom inspection.',
            },
          },
          {
            title: { ko: '스타터 템플릿 & 내 템플릿 저장', en: 'Starter Templates & My Templates' },
            desc: {
              ko: '테크·게임·브이로그·푸드·뷰티·교육·여행 등 카테고리별 템플릿을 불러와 바로 수정할 수 있으며, 완성한 디자인을 내 템플릿으로 저장해 재사용할 수 있습니다.',
              en: 'Load categorized templates (Tech, Gaming, Vlog, Food, Beauty, Education, Travel) and save your own designs as reusable templates.',
            },
          },
        ],
      },
      {
        id: 'viewport-controls',
        title: { ko: '캔버스 화면 이동 & 확대/축소', en: 'Canvas Pan & Zoom Controls' },
        bullets: [
          {
            label: { ko: '확대 / 축소 / 맞춤', en: 'Zoom In / Out / Fit' },
            desc: {
              ko: '상단 툴바 또는 단축키 `-` / `+` / `0`(화면 맞춤) / `1`(100% 보기)로 배율을 빠르게 전환합니다.',
              en: 'Switch zoom quickly via toolbar buttons or `-` / `+` / `0` (Fit) / `1` (100%).',
            },
          },
          {
            label: { ko: '마우스 휠 자유 확대', en: 'Cursor-Centered Wheel Zoom' },
            desc: {
              ko: 'Option(Alt) 키를 누른 채 마우스 휠을 굴리면 커서 위치를 중심으로 부드럽게 확대·축소됩니다.',
              en: 'Hold Option (Alt) and scroll the mouse wheel to zoom smoothly toward the cursor.',
            },
          },
          {
            label: { ko: '화면 이동 (손 도구)', en: 'Panning (Hand Tool)' },
            desc: {
              ko: 'Space 키를 누른 채 캔버스를 드래그하면 작업 화면을 자유롭게 이동할 수 있습니다.',
              en: 'Hold Space and drag anywhere on the canvas to pan the viewport.',
            },
          },
        ],
      },
      {
        id: 'save-autosave',
        title: { ko: '프로젝트 저장 (.artmaru) & 자동 저장', en: 'Saving (.artmaru) & Auto-Save' },
        bullets: [
          {
            label: { ko: '프로젝트 파일 (.artmaru)', en: 'Project File (.artmaru)' },
            desc: {
              ko: '모든 레이어, 글꼴 설정, 이미지, 배경을 하나의 파일로 저장해 언제든 다시 이어서 편집할 수 있습니다.',
              en: 'Stores all layers, font settings, images, and backgrounds in one file so you can resume editing anytime.',
            },
          },
          {
            label: { ko: '자동 저장 및 복구', en: 'Auto-Save & Recovery' },
            desc: {
              ko: '설정에서 자동 저장 주기를 조절할 수 있으며, 예기치 않게 종료되어도 다음 실행 시 작업을 복구할 수 있습니다.',
              en: 'Configure the auto-save interval in Settings; if the app closes unexpectedly, you can restore your work on next launch.',
            },
          },
        ],
        shortcuts: [
          { keys: ['MOD', 'S'], desc: { ko: '프로젝트 저장', en: 'Save project' } },
          { keys: ['MOD', 'SHIFT', 'S'], desc: { ko: '다른 이름으로 저장', en: 'Save project as' } },
          { keys: ['MOD', 'O'], desc: { ko: '프로젝트 열기', en: 'Open project' } },
          { keys: ['MOD', 'Z'], desc: { ko: '실행 취소', en: 'Undo' } },
        ],
      },
    ],
  },
  {
    id: 'safe-zone',
    num: '02',
    icon: 'shield',
    title: { ko: '안전영역 & 기기별 규격', en: 'Safe Zones & Dimensions' },
    shortDesc: {
      ko: '배너 기기별 노출 영역, 프로필 정원 안전영역, 스냅·축 고정 이동',
      en: 'Banner crop zones, profile circular mask, snap & axis-lock move',
    },
    lead: {
      ko: '유튜브 배너는 하나의 2560×1440 이미지를 기기별로 다르게 잘라 보여주고, 프로필 사진은 800×800 정사각형을 원형으로 크롭합니다. 안전영역 가이드를 켜면 어떤 기기에서도 잘리지 않는 균형 잡힌 구도를 만들 수 있습니다.',
      en: 'YouTube crops a single 2560×1440 banner differently per device and crops 800×800 profile photos into a circle. Keep Safe Zones enabled so every layout stays balanced.',
    },
    sections: [
      {
        id: 'safe-zone-map',
        title: { ko: '배너 기기별 노출 규격 이해하기', en: 'Banner Device Display Dimensions' },
        diagram: 'safe-zone',
        callout: {
          kind: 'tip',
          title: { ko: '핵심 디자인 원칙', en: 'Golden Rule' },
          body: {
            ko: '채널명, 슬로건, 인물 얼굴, 로고는 반드시 중앙 1546×423 영역 안에 배치하세요. 바깥쪽 영역은 배경 이미지나 그라데이션으로 자연스럽게 채우는 것이 좋습니다.',
            en: 'Always place your channel name, tagline, portrait faces, and logo inside the central 1546×423 area, and extend background visuals to the full 2560×1440 canvas.',
          },
        },
      },
      {
        id: 'profile-safe-zone',
        title: { ko: '프로필 사진 (800×800) 정원 안전영역', en: 'Profile Picture (800×800) Circular Safe Zone' },
        bullets: [
          {
            label: { ko: '정원 크롭 가이드 & 여백 마스킹', en: 'Circular Crop Guide & Dimming' },
            desc: {
              ko: '프로필 프로젝트에서는 정사각형 캔버스 위에 원형 안전영역을 표시하고 바깥 모서리 여백을 마스킹해 실제 유튜브 노출 범위를 즉시 확인할 수 있습니다.',
              en: 'Profile projects show a circular crop guide over the square canvas and dim outer corners to preview the exact YouTube appearance.',
            },
          },
          {
            label: { ko: '정사각형 · 정원 동시 미리보기', en: 'Square & Circle Dual Preview' },
            desc: {
              ko: '미리보기에서 원본 정사각형과 실제 유튜브에 표시되는 원형 프로필을 동시에 비교할 수 있습니다.',
              en: 'Compare both the square source and circular YouTube crop side by side in preview.',
            },
          },
        ],
      },
      {
        id: 'safe-zone-controls',
        title: { ko: '안전영역 설정, 스마트 스냅 & 축 고정 이동', en: 'Guide Controls, Smart Snap & Axis Lock' },
        bullets: [
          {
            label: { ko: '표시 On/Off 및 기기 마스크', en: 'Toggle & Device Preview Masks' },
            desc: {
              ko: '상단 툴바의 [안전영역] 버튼으로 켜고 끄며, 모바일·PC·TV 마스크로 해당 기기에서 보이지 않는 영역을 어둡게 가려 확인할 수 있습니다.',
              en: 'Toggle visibility from the toolbar and dim cropped areas with Mobile, PC, or TV masks.',
            },
          },
          {
            label: { ko: '눈금자 & 스마트 스냅', en: 'Rulers & Smart Snap' },
            desc: {
              ko: '개체 이동 시 안전영역 중앙선과 다른 개체 경계에 자동으로 스냅됩니다. 이동 중 Option(Alt) 또는 Cmd(Ctrl)를 누르면 스냅을 일시 해제합니다.',
              en: 'Objects magnetically snap to centerlines and neighbors. Hold Option(Alt) or Cmd(Ctrl) to temporarily disable snapping.',
            },
          },
          {
            label: { ko: 'Shift 수평·수직 축 고정 이동', en: 'Shift Axis-Locked Move' },
            desc: {
              ko: '개체를 드래그할 때 Shift 키를 누르면 수평 또는 수직 축으로 고정되어 정렬을 흐트러뜨리지 않고 깔끔하게 이동할 수 있습니다.',
              en: 'Hold Shift while dragging an object to lock movement strictly along the horizontal or vertical axis.',
            },
          },
        ],
      },
    ],
  },
  {
    id: 'background',
    num: '03',
    icon: 'palette',
    title: { ko: '배경 꾸미기', en: 'Customizing Backgrounds' },
    shortDesc: {
      ko: '단색, 다중 스톱 그라데이션 편집기, 샘플·내 이미지 배경',
      en: 'Solid colors, multi-stop gradient editor, samples & custom photos',
    },
    lead: {
      ko: '배너 제작의 1단계는 전체 분위기를 결정하는 배경 설정입니다. 우측 인스펙터의 [배경] 섹션이나 빈 캔버스를 클릭해 시작하세요.',
      en: 'Step 1 of creating a banner is setting the background. Click an empty canvas area or open the Background section in the Right Inspector.',
    },
    sections: [
      {
        id: 'bg-types',
        title: { ko: 'STEP 1. 4가지 배경 스타일 선택', en: 'STEP 1. 4 Background Modes' },
        image: 'step-1',
        imageCaption: {
          ko: '단색·그라데이션·샘플 이미지·내 사진으로 채널 분위기를 완성합니다.',
          en: 'Set the mood using solid colors, gradients, samples, or your own photos.',
        },
        bullets: [
          {
            label: { ko: '단색 배경', en: 'Solid Color' },
            desc: {
              ko: '색상 선택기와 즐겨찾기 색상으로 깔끔한 브랜드 컬러 배경을 만듭니다.',
              en: 'Use the color picker and favorite swatches for a crisp brand-colored backdrop.',
            },
          },
          {
            label: { ko: '고급 그라데이션 편집기', en: 'Advanced Gradient Editor' },
            desc: {
              ko: '선형·방사형·레인보우 그라데이션을 지원하며 다중 색상 스톱, 스톱별 투명도, 각도, 중심점을 세밀하게 조절할 수 있습니다.',
              en: 'Create linear, radial, and rainbow gradients with multiple color stops, per-stop opacity, angle, and center point controls.',
            },
          },
          {
            label: { ko: '샘플 배경 갤러리', en: 'Sample Backgrounds' },
            desc: {
              ko: '고해상도 내장 샘플 배경을 클릭 한 번으로 적용해 빠르게 시안을 완성할 수 있습니다.',
              en: 'Apply high-resolution bundled sample wallpapers in a single click.',
            },
          },
          {
            label: { ko: '내 이미지 배경', en: 'Custom Image Background' },
            desc: {
              ko: 'PC의 사진 파일을 배경으로 불러온 뒤 확대/축소, 불투명도, 색감 보정을 적용할 수 있습니다.',
              en: 'Import your own photo and adjust scale, opacity, and color grading.',
            },
          },
        ],
      },
      {
        id: 'bg-move',
        title: { ko: '배경 이미지 위치 빠르게 이동하기', en: 'Repositioning Background Images' },
        paragraphs: [
          {
            ko: '배경 이미지를 적용한 상태에서 Cmd(macOS) 또는 Ctrl(Windows) 키를 누른 채 빈 캔버스 영역을 드래그하면 배경 이미지의 위치를 직관적으로 이동할 수 있습니다.',
            en: 'Hold Cmd (macOS) or Ctrl (Windows) and drag on an empty canvas area to reposition the background image smoothly.',
          },
        ],
        shortcuts: [
          {
            keys: ['MOD', '빈 캔버스 드래그'],
            desc: { ko: '배경 이미지 위치 이동', en: 'Move background image position' },
          },
        ],
      },
    ],
  },
  {
    id: 'text-fonts',
    num: '04',
    icon: 'type',
    title: { ko: '글자 & 글꼴 디자인', en: 'Text & Font Design' },
    shortDesc: {
      ko: '인라인 편집, 한글 내장 폰트, 다중 외곽선, 원근 그림자 & 프리셋',
      en: 'Inline editing, bundled Korean fonts, multi-stroke, perspective shadow',
    },
    lead: {
      ko: '배너 제작의 2단계는 채널명과 핵심 문구를 돋보이게 만드는 글자 편집입니다. 내장 한글 폰트와 강력한 스타일 효과로 시선을 사로잡는 타이틀을 만들어 보세요.',
      en: 'Step 2 focuses on making your channel name and tagline pop with rich typography, bundled fonts, and advanced effects.',
    },
    sections: [
      {
        id: 'text-add-edit',
        title: { ko: 'STEP 2. 글자 추가 및 인라인 편집', en: 'STEP 2. Adding & Editing Text' },
        image: 'step-2',
        imageCaption: {
          ko: '채널명과 소개 문구를 입력하고 폰트·크기·외곽선·그림자를 조정합니다.',
          en: 'Type your channel title and fine-tune font, size, strokes, and shadows.',
        },
        steps: [
          {
            title: { ko: '글자 레이어 배치', en: 'Place Text Layer' },
            desc: {
              ko: '좌측 도구에서 글자(T)를 선택하고 캔버스를 클릭하거나, 우측 레이어 패널의 [글자] 버튼을 누르세요.',
              en: 'Select the Text tool (T) and click the canvas, or click [Text] in the Layers panel.',
            },
          },
          {
            title: { ko: '캔버스에서 바로 수정', en: 'Inline Canvas Editing' },
            desc: {
              ko: '글자 레이어를 더블클릭하면 캔버스 위에서 바로 문구를 입력·수정할 수 있습니다. Cmd/Ctrl+Enter로 완료하고 Esc로 취소합니다.',
              en: 'Double-click any text layer to edit directly on the canvas. Press Cmd/Ctrl+Enter to confirm or Esc to cancel.',
            },
          },
        ],
      },
      {
        id: 'fonts-presets',
        title: { ko: '글꼴 선택, 타이포그래피 프리셋 & 고급 효과', en: 'Fonts, Presets & Advanced Effects' },
        bullets: [
          {
            label: { ko: '내장 한글 폰트 & Google Fonts', en: 'Bundled Korean Fonts & Google Fonts' },
            desc: {
              ko: '다양한 한글 글꼴이 기본 내장되어 있으며, 글꼴 선택 창에서 Google Fonts를 검색해 바로 내려받아 사용할 수 있습니다.',
              en: 'Dozens of curated Korean & Latin fonts are bundled, and you can search/download Google Fonts right inside the font picker.',
            },
          },
          {
            label: { ko: '타이포그래피 스타일 프리셋', en: 'Typography Style Presets' },
            desc: {
              ko: '화이트 볼드+그림자, 배지 박스, 옐로우 외곽선, 네온 글로우, 골드 그라데이션 등 프리셋을 한 번에 적용하고 나만의 프리셋을 저장할 수 있습니다.',
              en: 'Apply one-click text presets and save your own custom styles for reuse.',
            },
          },
          {
            label: { ko: '다중 외곽선(최대 3단) & 그라데이션', en: 'Multi-Stroke (up to 3) & Gradient Fill' },
            desc: {
              ko: '유튜브 썸네일/배너 스타일의 입체적인 2~3중 외곽선, 그라데이션 채우기, 배경 박스(여백·둥근 모서리)를 자유롭게 조합합니다.',
              en: 'Layer up to 3 strokes, gradient fills, and background pill boxes for bold banner typography.',
            },
          },
          {
            label: { ko: '원근/왜곡 변형 & Z축 원근 그림자', en: 'Perspective Transform & Z-Axis Shadow' },
            desc: {
              ko: '글자와 개체에 원근/왜곡 변형을 적용하고, 기울기·원근 폭·그라데이션·흐림 감쇠를 지원하는 Z축 원근 그림자를 더할 수 있습니다.',
              en: 'Apply perspective/skew transforms and realistic Z-axis perspective shadows with falloff blur and opacity.',
            },
          },
        ],
      },
    ],
  },
  {
    id: 'image-bg-remove',
    num: '05',
    icon: 'image',
    title: { ko: '이미지 편집, AI 누끼 & 생성', en: 'Images, AI Cutout & Generation' },
    shortDesc: {
      ko: '캔버스 채우기/맞추기, 레벨·커브 보정, AI 배경 제거, AI 이미지 생성',
      en: 'Canvas fill/fit, levels & curves, AI cutout & AI image generation',
    },
    lead: {
      ko: '인물·제품 사진 불러오기부터 색감 보정, 100% 로컬 AI 배경 제거(누끼), 그리고 AI 이미지 생성과 라이브러리 관리까지 별도 프로그램 없이 한 번에 처리할 수 있습니다.',
      en: 'Import photos, adjust colors with Levels/Curves, remove backgrounds locally with AI, and generate or manage images right inside ArtMaru.',
    },
    sections: [
      {
        id: 'image-import-adjust',
        title: { ko: '이미지 배치, 자르기 & 색감 보정', en: 'Placement, Crop & Color Grading' },
        bullets: [
          {
            label: { ko: '불러오기 & 드래그 앤 드롭', en: 'Import & Drag-and-Drop' },
            desc: {
              ko: '상단 버튼으로 이미지를 불러오거나 Finder/탐색기에서 캔버스로 직접 끌어다 놓으세요. 자주 쓰는 이미지는 이미지 라이브러리에 보관해 재사용할 수 있습니다.',
              en: 'Import via toolbar or drag files onto the canvas. Save frequently used assets in the Image Library.',
            },
          },
          {
            label: { ko: '캔버스 채우기 / 캔버스 맞추기', en: 'Fill Canvas / Fit Canvas' },
            desc: {
              ko: '크롭 비율을 반영해 이미지를 캔버스 정중앙에 빈틈없이 채우거나(Fill) 전체가 보이도록 맞춥니다(Fit).',
              en: 'Snap cropped images cleanly to fill or fit the center of the canvas in one click.',
            },
          },
          {
            label: { ko: '자르기 (Crop) & 반전', en: 'Crop & Flip' },
            desc: {
              ko: '좌측 자르기 도구로 필요한 영역만 남기고, 우측 인스펙터에서 좌우/상하 반전과 중앙 기준 크기 조절을 활용하세요.',
              en: 'Trim with the Crop tool and flip horizontally/vertically or resize from center in the inspector.',
            },
          },
          {
            label: { ko: '색감 프리셋 · 레벨 · 커브', en: 'Filters, Levels & Curves' },
            desc: {
              ko: '비비드·시네마·빈티지·흑백 필터, 밝기/대비/채도/색온도와 실시간 히스토그램 기반 레벨·톤 커브를 지원합니다.',
              en: 'Apply filter presets, basic tone sliders, and live histogram Levels & Curves controls.',
            },
          },
        ],
      },
      {
        id: 'ai-bg-remove',
        title: { ko: 'AI 배경 제거 (누끼 따기)', en: 'AI Background Removal' },
        steps: [
          {
            title: { ko: '배경 제거 창 열기', en: 'Open Background Removal' },
            desc: {
              ko: '이미지 레이어를 선택한 상태에서 우측 인스펙터의 [배경 제거] 버튼을 클릭합니다.',
              en: 'Select an image layer and click [Remove Background] in the Right Inspector.',
            },
          },
          {
            title: { ko: '제거 엔진 선택', en: 'Choose Removal Engine' },
            desc: {
              ko: 'macOS Apple Vision(기본 내장·초고속), 로컬 AI ONNX 모델(고정밀), 또는 색상 기준 제거 모드 중 이미지에 맞는 방식을 선택하세요.',
              en: 'Pick Apple Vision (fast native macOS 14+), local ONNX AI models (high precision), or Color-based removal.',
            },
          },
          {
            title: { ko: '복원/지우기 브러시 & 영역 도구로 보정', en: 'Refine with Brushes & Area Tools' },
            desc: {
              ko: '덜 지워진 부분이나 살릴 영역을 복원/지우기 브러시([ / ] 키로 크기 조절) 및 영역 도구로 정밀하게 다듬고 경계 부드러움(Feather)을 조절해 적용합니다.',
              en: 'Touch up edges using Restore/Erase brushes (resize with [ and ]) and area selection tools, then adjust feathering and apply.',
            },
          },
        ],
        callout: {
          kind: 'info',
          title: { ko: '완전한 로컬 처리', en: '100% Local Processing' },
          body: {
            ko: 'AI 배경 제거는 외부 서버로 사진을 전송하지 않고 사용자 기기 내부에서만 처리되므로 개인정보 걱정 없이 사용할 수 있습니다.',
            en: 'AI background removal runs entirely on your device without uploading images to any external server.',
          },
        },
      },
      {
        id: 'ai-image-gen',
        title: { ko: 'AI 이미지 생성 & 이미지 라이브러리', en: 'AI Image Generation & Library' },
        paragraphs: [
          {
            ko: '지원되는 AI 이미지 공급자를 연결해 배너 배경이나 소품 이미지를 프롬프트로 바로 생성하고, 생성하거나 불러온 이미지를 라이브러리에 모아 언제든 꺼내 쓸 수 있습니다.',
            en: 'Connect supported AI image providers to generate custom backgrounds or assets from prompts, and keep them organized in your local Image Library.',
          },
        ],
      },
    ],
  },
  {
    id: 'shapes-pen-brush',
    num: '06',
    icon: 'pen',
    title: { ko: '도형, 클립아트, 브러시 & 펜 도구', en: 'Shapes, Clipart, Brush & Pen' },
    shortDesc: {
      ko: '도형·호·별·선 스타일, Figma 스타일 브러시, 마킹/올가미 & 펜 도구',
      en: 'Shapes/arcs/stars, Figma-style brushes, marquee/lasso & Bézier pen',
    },
    lead: {
      ko: '배너 제작의 3단계(선택)로 도형·클립아트·브러시·펜 도구를 활용해 배너의 완성도와 개성을 한 단계 끌어올려 보세요.',
      en: 'Step 3 (optional): elevate your design with shapes, clipart, Figma-style brushes, selections, and Bézier pen paths.',
    },
    sections: [
      {
        id: 'shapes-clipart',
        title: { ko: 'STEP 3. 도형, 호/별, 클립아트 & 브러시', en: 'STEP 3. Shapes, Arcs/Stars, Clipart & Brush' },
        image: 'step-3',
        imageCaption: {
          ko: '도형과 클립아트를 더해 브랜드만의 포인트를 연출할 수 있습니다. (선택 단계)',
          en: 'Add shapes and clipart stickers to give your banner a signature look. (Optional)',
        },
        bullets: [
          {
            label: { ko: '도형, 호(Arc), 별 & 선 스타일', en: 'Shapes, Arcs, Stars & Line Styles' },
            desc: {
              ko: '사각형·원형·삼각형·별(외곽 꼭짓점 거리 조절 가능)·호·선·화살표·곡선 화살표를 그리며, 실선·점선·파선 스타일과 도형 이미지 마스크를 지원합니다.',
              en: 'Draw rectangles, ellipses, triangles, stars (adjustable outer vertex distance), arcs, lines, and arrows with solid/dotted/dashed styles and image masks.',
            },
          },
          {
            label: { ko: '클립아트 & 내 클립아트 등록', en: 'Clipart & Custom Uploads' },
            desc: {
              ko: '구독 버튼, 알림 종, SNS 아이콘, 배지 등 기본 클립아트를 제공하고 자주 쓰는 내 로고(SVG/PNG)를 등록해 재사용할 수 있습니다.',
              en: 'Insert subscribe badges, bells, and social icons, or upload your own SVG/PNG logos.',
            },
          },
          {
            label: { ko: 'Figma 스타일 브러시 (B)', en: 'Figma-Style Brushes (B)' },
            desc: {
              ko: '잉크·캘리그라피·마커·목탄·분필·에어브러시·점선·스캐터 브러시로 손글씨나 질감 있는 포인트를 그립니다. [ / ] 키로 굵기를 즉시 조절하세요.',
              en: 'Paint with Ink, Calligraphy, Marker, Charcoal, Chalk, Airbrush, Dashed, and Scatter presets. Resize with [ and ].',
            },
          },
        ],
      },
      {
        id: 'marquee-lasso',
        title: { ko: '선택 영역 (마킹 & 올가미)', en: 'Marquee & Lasso Selections' },
        paragraphs: [
          {
            ko: '사각/원형 마킹 또는 자유/다각형 올가미로 이미지의 특정 영역을 선택한 뒤, 해당 부분만 새 레이어로 복제(Cmd/Ctrl+J), 복사/붙여넣기(Cmd/Ctrl+C/V), 또는 삭제(Delete)할 수 있습니다.',
            en: 'Select any region with Rect/Ellipse Marquee or Freehand/Polygonal Lasso, then duplicate to a new layer (Cmd/Ctrl+J), copy/paste, or delete it.',
          },
        ],
        shortcuts: [
          { keys: ['SHIFT', '드래그'], desc: { ko: '기존 선택 영역에 추가', en: 'Add to selection' } },
          { keys: ['ALT', '드래그'], desc: { ko: '기존 선택 영역에서 제외', en: 'Subtract from selection' } },
          { keys: ['MOD', 'J'], desc: { ko: '선택 영역을 새 레이어로 복제', en: 'Duplicate selection to new layer' } },
          { keys: ['MOD', 'D'], desc: { ko: '선택 영역 해제 (Esc 가능)', en: 'Deselect (or Esc)' } },
        ],
      },
      {
        id: 'pen-tool',
        title: { ko: '펜 도구 (P) — 베지어 패스 & 정밀 오려내기', en: 'Pen Tool (P) — Bézier Paths & Cutout' },
        steps: [
          {
            title: { ko: '기준점 찍기 & 곡선 만들기', en: 'Plot Anchors & Curves' },
            desc: {
              ko: '클릭하면 직선 기준점이 추가되고, 클릭 후 드래그하면 부드러운 베지어 곡선 핸들이 생성됩니다. 시작점을 다시 클릭하면 닫힌 패스가 완성됩니다.',
              en: 'Click for straight corners or click-and-drag for smooth Bézier curves. Click the starting anchor to close the path.',
            },
          },
          {
            title: { ko: '기준점 미세 조정', en: 'Refine Anchors' },
            desc: {
              ko: 'Cmd/Ctrl+드래그로 기준점을 이동하고, Option(Alt)+드래그로 곡선 핸들의 대칭을 해제해 뾰족한 꺾임을 만들 수 있습니다.',
              en: 'Cmd/Ctrl+drag moves an anchor point; Option(Alt)+drag breaks handle symmetry for sharp corners.',
            },
          },
          {
            title: { ko: '오려내기 또는 선택 영역 변환', en: 'Cutout or Convert to Selection' },
            desc: {
              ko: '닫힌 패스에서 Enter를 누르면 이미지 오려내기가 적용되고, Cmd/Ctrl+Enter를 누르면 패스를 선택 영역(마킹)으로 변환합니다.',
              en: 'Press Enter on a closed path to cut out the image, or Cmd/Ctrl+Enter to convert it into a marquee selection.',
            },
          },
        ],
      },
    ],
  },
  {
    id: 'layers-align',
    num: '07',
    icon: 'layers',
    title: { ko: '레이어 관리, 그룹 & 정렬', en: 'Layers, Groups & Alignment' },
    shortDesc: {
      ko: '순서·잠금·그룹·클리핑 마스크·블렌드 모드·8종 정렬·분배',
      en: 'Order, lock, groups, clipping masks, blend modes & 8 align tools',
    },
    lead: {
      ko: '배너 제작의 4단계는 전체 구성을 다듬는 단계입니다. 레이어 그룹, 클리핑 마스크, 그리고 8종 정렬·분배 기능으로 균형 잡힌 배너를 완성하세요.',
      en: 'Step 4 is refining your overall layout with layer groups, clipping masks, and 8 alignment & distribution controls.',
    },
    sections: [
      {
        id: 'align-distribute',
        title: { ko: 'STEP 4. 전체적인 구성 다듬기 & 8종 정렬·분배', en: 'STEP 4. Refine Layout & 8 Align Tools' },
        image: 'step-4',
        imageCaption: {
          ko: '안전영역 안에서 요소들의 위치, 크기, 여백의 균형을 맞춥니다.',
          en: 'Balance positions, sizes, and spacing within the safe area.',
        },
        paragraphs: [
          {
            ko: '개체를 1개만 선택한 상태에서 상단 정렬 버튼을 누르면 캔버스 기준으로 정렬됩니다. Shift 또는 Cmd/Ctrl 클릭으로 2개 이상을 선택하면 선택한 개체들끼리 정렬 및 균등 분배할 수 있습니다.',
            en: 'With 1 object selected, top toolbar buttons align relative to the canvas. Select 2+ objects (Shift/Cmd/Ctrl+click) to align or distribute them relative to each other.',
          },
        ],
        shortcuts: [
          { keys: ['MOD', 'G'], desc: { ko: '선택한 레이어 그룹 묶기', en: 'Group selected layers' } },
          { keys: ['MOD', 'SHIFT', 'G'], desc: { ko: '그룹 해제', en: 'Ungroup layers' } },
          { keys: ['MOD', 'J'], desc: { ko: '선택한 레이어 복제', en: 'Duplicate selected layer(s)' } },
          { keys: ['SHIFT', '드래그'], desc: { ko: '수평/수직 축 고정 이동', en: 'Axis-locked move' } },
          { keys: ['ALT', '드래그'], desc: { ko: '개체 복제하며 이동', en: 'Duplicate while dragging' } },
          { keys: ['← ↑ → ↓'], desc: { ko: '1px 미세 이동 (Shift 함께 10px)', en: 'Nudge 1px (10px with Shift)' } },
        ],
      },
      {
        id: 'layer-basics',
        title: { ko: '레이어 패널 & 클리핑 마스크', en: 'Layers Panel & Clipping Masks' },
        bullets: [
          {
            label: { ko: '순서 변경 · 표시 숨김 · 잠금', en: 'Reorder, Visibility & Lock' },
            desc: {
              ko: '목록 위쪽 레이어가 캔버스 앞쪽에 표시됩니다. 드래그로 순서를 바꾸고 눈/자물쇠 아이콘으로 표시와 잠금을 제어하세요.',
              en: 'Higher layers sit in front. Drag to reorder, and use eye/lock icons to hide or protect layers.',
            },
          },
          {
            label: { ko: '그룹 & 클리핑 마스크', en: 'Groups & Clipping Masks' },
            desc: {
              ko: '관련 레이어를 폴더(그룹)로 묶어 한꺼번에 이동하거나, 클리핑 마스크를 적용해 아래 레이어 모양 안으로 이미지를 깔끔하게 채워 넣을 수 있습니다.',
              en: 'Organize layers into groups to move together, and use clipping masks to constrain images inside lower layers.',
            },
          },
          {
            label: { ko: '불투명도 & 블렌드 모드', en: 'Opacity & Blend Modes' },
            desc: {
              ko: '레이어별 투명도와 Multiply, Screen, Overlay 등의 블렌드 모드로 배경과 자연스럽게 합성할 수 있습니다.',
              en: 'Adjust per-layer opacity and blend modes (Multiply, Screen, Overlay, etc.) for rich compositing.',
            },
          },
        ],
      },
    ],
  },
  {
    id: 'preview-export',
    num: '08',
    icon: 'download',
    title: { ko: '미리보기 & 이미지 내보내기', en: 'Preview & Export' },
    shortDesc: {
      ko: '4기기 미리보기, 내 실제 채널 미리보기, 배너(6MB)·프로필(4MB) 저장',
      en: '4-device preview, live channel preview & JPG/PNG export limits',
    },
    lead: {
      ko: '배너 제작의 5단계는 실제 유튜브 화면에서 결과를 점검하고 최적의 화질과 용량으로 저장하는 것입니다.',
      en: 'Step 5 is verifying how your banner or profile looks in YouTube’s actual interface and exporting at the optimal size.',
    },
    sections: [
      {
        id: 'youtube-preview',
        title: { ko: '4기기 유튜브 미리보기 & 내 채널 실제 미리보기', en: '4-Device & Live Channel Preview' },
        bullets: [
          {
            label: { ko: 'PC · 모바일 · 태블릿 · TV 미리보기', en: 'PC, Mobile, Tablet & TV Previews' },
            desc: {
              ko: '상단 툴바의 미리보기 버튼을 누르면 실제 유튜브 4가지 기기 화면에 적용된 모습을 라이트/다크 모드로 비교할 수 있습니다.',
              en: 'Compare your artwork across PC, Mobile, Tablet, and TV YouTube layouts in both Light and Dark themes.',
            },
          },
          {
            label: { ko: '연결된 내 채널 첫 페이지 미리보기', en: 'Connected Channel Live Preview' },
            desc: {
              ko: '유튜브 계정을 연결하면 내 실제 채널명, 핸들, 설명, 구독자/동영상 수, 최신 영상 4개가 반영된 화면에서 배너와 프로필 결과를 그대로 확인할 수 있습니다.',
              en: 'When connected, preview with your actual channel name, handle, bio, stats, and 4 latest videos.',
            },
          },
          {
            label: { ko: '전체화면 미리보기', en: 'Fullscreen Preview' },
            desc: {
              ko: '가이드선과 UI를 모두 숨기고 완성본만 전체화면으로 검토할 수 있습니다. (Esc로 닫기)',
              en: 'Inspect your clean artwork fullscreen without UI overlays (press Esc to close).',
            },
          },
        ],
      },
      {
        id: 'export-tips',
        title: { ko: 'STEP 5. 배너·프로필 이미지 저장 (JPG / PNG)', en: 'STEP 5. Export Banner & Profile (JPG / PNG)' },
        image: 'step-5',
        imageCaption: {
          ko: '완성한 배너와 프로필을 유튜브 권장 규격과 용량에 맞춰 저장합니다.',
          en: 'Save your finished banner or profile optimized for YouTube limits.',
        },
        steps: [
          {
            title: { ko: '포맷 및 품질 선택', en: 'Choose Format & Quality' },
            desc: {
              ko: '상단 [내보내기]를 클릭해 PNG 또는 JPG 포맷을 선택합니다. 사진이 많은 배너는 JPG(품질 90~95%)가 선명하면서 용량이 작아 추천됩니다.',
              en: 'Click [Export] and choose PNG or JPG. For photo-rich banners, JPG at 90–95% quality balances crispness and file size.',
            },
          },
          {
            title: { ko: '자동 용량 최적화 확인', en: 'Check Automatic Optimization' },
            desc: {
              ko: '배너는 유튜브 최대 용량(6MB), 프로필은 4MB 이하가 되도록 예상 파일 크기를 확인하고 저장하세요.',
              en: 'Keep banners under YouTube’s 6MB limit and profiles under 4MB using the live file size preview.',
            },
          },
        ],
        callout: {
          kind: 'warn',
          title: { ko: '유튜브 업로드 공식 권장 규격', en: 'YouTube Official Upload Specs' },
          body: {
            ko: '채널 배너: 2560 × 1440 px / 6MB 이하 · 프로필 사진: 800 × 800 px / 4MB 이하 (JPG 또는 PNG). 아트마루가 기본 해상도에 맞춰 자동으로 저장합니다.',
            en: 'Banner: 2560 × 1440 px / max 6MB · Profile: 800 × 800 px / max 4MB (JPG or PNG). ArtMaru exports at exact specs automatically.',
          },
        },
      },
    ],
  },
  {
    id: 'youtube-publish',
    num: '09',
    icon: 'youtube',
    title: { ko: '유튜브 연동, 직접 등록 & FAQ', en: 'YouTube Publish & FAQ' },
    shortDesc: {
      ko: 'Google OAuth 연결, 배너 직접 업로드, 업데이트 안내 & 개인정보 FAQ',
      en: 'Google OAuth connect, direct banner publish, updates & FAQ',
    },
    lead: {
      ko: '배너 제작의 6단계(팁)는 완성한 배너를 내 유튜브 채널에 직접 등록하는 것입니다. 계정 연결부터 자주 묻는 질문까지 확인해 보세요.',
      en: 'Step 6 (tip): connect your YouTube account to publish banners straight from ArtMaru, plus updates and FAQ.',
    },
    sections: [
      {
        id: 'direct-publish',
        title: { ko: 'STEP 6. 내 채널에 직접 등록하기', en: 'STEP 6. Publish Directly to Your Channel' },
        image: 'step-6',
        imageCaption: {
          ko: '유튜브 계정을 앱에 연결하면 완성한 배너를 바로 채널에 적용할 수 있습니다.',
          en: 'Connect your YouTube account to upload and apply banners straight from the app.',
        },
        steps: [
          {
            title: { ko: 'Google 계정 / 채널 연결', en: 'Connect Google Account / Channel' },
            desc: {
              ko: '앱 내 유튜브 연결 패널에서 OAuth 클라이언트 정보를 등록하고 로그인을 승인합니다. 처음이라면 패널의 [유튜브 연결 가이드]를 참고하세요.',
              en: 'Register your OAuth client credentials in the YouTube Connect panel and approve sign-in. Open the built-in Connect Guide if it’s your first time.',
            },
          },
          {
            title: { ko: '배너 직접 업로드', en: 'Direct Banner Upload' },
            desc: {
              ko: '배너 작업 후 [유튜브에 등록]을 실행하면 6MB 이하로 자동 최적화되어 YouTube Data API v3로 채널에 즉시 적용됩니다.',
              en: 'Run Publish to YouTube on a banner project to auto-optimize under 6MB and apply it via YouTube Data API v3.',
            },
          },
          {
            title: { ko: '프로필 사진 저장 & 스튜디오 열기', en: 'Save Profile & Open Studio' },
            desc: {
              ko: '프로필 사진은 4MB 이하로 자동 최적화해 저장한 뒤, YouTube Studio 프로필 설정 화면을 자동으로 열어 바로 교체할 수 있도록 돕습니다.',
              en: 'Profile images auto-optimize under 4MB and ArtMaru opens YouTube Studio’s customization page so you can swap it immediately.',
            },
          },
        ],
      },
      {
        id: 'updates-faq',
        title: { ko: '업데이트 안내 & 자주 묻는 질문 (FAQ)', en: 'Updates & Frequently Asked Questions' },
        bullets: [
          {
            label: { ko: 'Q. 작업 파일이나 이미지가 외부 서버에 저장되나요?', en: 'Q. Are my files or images uploaded anywhere?' },
            desc: {
              ko: '아니요. 아트마루는 100% 로컬 전용 앱으로, 모든 프로젝트·이미지·AI 배경 제거 작업은 사용자 기기 내부에서만 처리됩니다.',
              en: 'No. ArtMaru is 100% local-only—all projects, images, and AI background removals stay strictly on your device.',
            },
          },
          {
            label: { ko: 'Q. 새 버전 업데이트는 어떻게 확인하나요?', en: 'Q. How do I check for app updates?' },
            desc: {
              ko: 'GitHub 릴리스 기준 자동 업데이트 확인을 지원하며, [도움말] 메뉴에서 새 버전 안내 창을 언제든 확인할 수 있습니다.',
              en: 'ArtMaru supports automatic update checks via GitHub Releases with a formatted update notice modal.',
            },
          },
          {
            label: { ko: 'Q. 단축키 전체 목록은 어디서 보나요?', en: 'Q. Where can I see all keyboard shortcuts?' },
            desc: {
              ko: '상단 메뉴 [도움말 > 단축키]를 클릭하거나 메인 창에서 Cmd/Ctrl + / 키를 누르면 검색 가능한 전체 단축키 안내 창이 열립니다.',
              en: 'Open [Help > Keyboard Shortcuts] from the top menu or press Cmd/Ctrl + / in the main window.',
            },
          },
        ],
      },
    ],
  },
];
