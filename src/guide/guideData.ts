export interface BiText {
  ko: string;
  en: string;
}

export interface GuideStep {
  title: BiText;
  desc: BiText;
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
    | 'download';
  title: BiText;
  shortDesc: BiText;
  lead: BiText;
  sections: GuideSection[];
}

export const QUICKSTART_STEPS: {
  num: string;
  chapterId: string;
  title: BiText;
  desc: BiText;
}[] = [
  {
    num: '1',
    chapterId: 'getting-started',
    title: { ko: '템플릿 또는 빈 캔버스로 시작', en: 'Start from Template or Blank' },
    desc: {
      ko: '상단 [새로 만들기]에서 채널 테마별 예시 배너를 고르거나 2560×1440 빈 캔버스로 시작하세요.',
      en: 'Pick a starter template by channel theme in [New] or start with a 2560×1440 blank canvas.',
    },
  },
  {
    num: '2',
    chapterId: 'safe-zone',
    title: { ko: '안전영역 안에 핵심 요소 배치', en: 'Place Key Elements in Safe Zone' },
    desc: {
      ko: '중앙 1546×423 안전영역 안에 채널명과 로고를 넣어야 모바일과 PC 모두 잘리지 않습니다.',
      en: 'Keep channel names and logos inside the central 1546×423 area so nothing crops on mobile or PC.',
    },
  },
  {
    num: '3',
    chapterId: 'text-fonts',
    title: { ko: '텍스트·이미지·AI 누끼로 꾸미기', en: 'Design with Text, Images & AI Cutout' },
    desc: {
      ko: '내장 한글 폰트, 스타일 프리셋, AI 배경 제거, 도형/클립아트로 완성도 높은 배너를 꾸며보세요.',
      en: 'Use bundled fonts, style presets, AI background removal, shapes, and clipart to polish your design.',
    },
  },
  {
    num: '4',
    chapterId: 'preview-export',
    title: { ko: '유튜브 미리보기 후 이미지 내보내기', en: 'Preview on YouTube & Export' },
    desc: {
      ko: '모바일·PC·TV 채널 화면 미리보기로 확인한 뒤 JPG/PNG(6MB 이하 권장)로 저장하세요.',
      en: 'Check mobile, desktop, and TV previews, then export as JPG or PNG (under YouTube’s 6MB limit).',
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
      ko: '화면 4대 영역, 템플릿 시작, 프로젝트 저장·자동 저장',
      en: '4 workspace areas, templates, project save & autosave',
    },
    lead: {
      ko: '아트마루(ArtMaru)는 유튜브 채널 배너(2560×1440) 제작에 최적화된 로컬 전용 데스크톱 편집기입니다. 화면 구성과 프로젝트 관리 방법을 먼저 익혀보세요.',
      en: 'ArtMaru is a local-only desktop editor built specifically for YouTube channel banners (2560×1440). Learn the workspace layout and project workflow.',
    },
    sections: [
      {
        id: 'workspace-layout',
        title: { ko: '화면 구성 한눈에 보기', en: 'Workspace Overview' },
        paragraphs: [
          {
            ko: '아트마루는 상단 툴바, 좌측 도구 모음, 중앙 캔버스, 우측 인스펙터 & 레이어 패널의 4개 영역으로 구성됩니다.',
            en: 'ArtMaru is organized into four areas: Top Toolbar, Left Tool Rail, Center Canvas, and Right Inspector & Layers Panel.',
          },
        ],
        diagram: 'workspace',
      },
      {
        id: 'project-start',
        title: { ko: '새 프로젝트 & 예시 템플릿', en: 'New Project & Templates' },
        steps: [
          {
            title: { ko: '시작 허브 열기', en: 'Open the Start Hub' },
            desc: {
              ko: '앱을 실행하거나 상단 툴바의 [새로 만들기]를 클릭하면 최근 프로젝트, 빈 캔버스, 카테고리별 예시 배너를 선택할 수 있습니다.',
              en: 'Launch the app or click [New] in the top toolbar to open recent projects, a blank canvas, or categorized starter templates.',
            },
          },
          {
            title: { ko: '템플릿 불러오기', en: 'Load a Template' },
            desc: {
              ko: '테크·게임·브이로그·푸드·뷰티 등 원하는 템플릿을 선택하면 배경과 텍스트 레이어가 바로 편집 가능한 상태로 열립니다.',
              en: 'Choose any template (Tech, Gaming, Vlog, Food, Beauty, etc.) to immediately edit its background and text layers.',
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
              ko: '모든 레이어, 폰트 설정, 이미지, 배경을 하나의 파일로 저장해 언제든 다시 이어서 편집할 수 있습니다.',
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
    title: { ko: '유튜브 배너 안전영역', en: 'YouTube Banner Safe Zones' },
    shortDesc: {
      ko: '모바일·태블릿·PC·TV 기기별 노출 영역과 스냅 가이드',
      en: 'Mobile, tablet, desktop & TV crop areas and snap guides',
    },
    lead: {
      ko: '유튜브 배너는 하나의 2560×1440 이미지를 시청자의 기기에 따라 다르게 잘라 보여줍니다. 아트마루의 안전영역 가이드를 켜고 작업하면 모든 기기에서 완벽한 구도를 유지할 수 있습니다.',
      en: 'YouTube crops a single 2560×1440 banner differently depending on the viewer’s device. Keep Safe Zones visible so your layout looks sharp everywhere.',
    },
    sections: [
      {
        id: 'safe-zone-map',
        title: { ko: '기기별 노출 규격 이해하기', en: 'Device Display Dimensions' },
        diagram: 'safe-zone',
        callout: {
          kind: 'tip',
          title: { ko: '핵심 디자인 원칙', en: 'Golden Rule' },
          body: {
            ko: '채널명, 슬로건, 인물 얼굴, 로고는 반드시 중앙 1546×423 영역 안에 배치하세요. 바깥쪽 영역은 배경 이미지나 패턴으로 자연스럽게 채우는 것이 좋습니다.',
            en: 'Always place your channel name, tagline, portrait faces, and logo inside the central 1546×423 area, and extend background visuals to the full 2560×1440 canvas.',
          },
        },
      },
      {
        id: 'safe-zone-controls',
        title: { ko: '안전영역 세부 설정 & 기기 미리보기 마스크', en: 'Safe Zone Options & Device Masks' },
        bullets: [
          {
            label: { ko: '표시 On/Off 및 투명도', en: 'Toggle & Opacity' },
            desc: {
              ko: '상단 툴바의 [안전영역] 버튼으로 빠르게 켜고 끄며, 옆 톱니바퀴 아이콘에서 가이드 투명도와 테두리 그림자를 조절할 수 있습니다.',
              en: 'Toggle visibility from the top toolbar [Safe Zones] button and adjust guide opacity or outline shadow in the adjacent options popover.',
            },
          },
          {
            label: { ko: '기기 미리보기 마스크', en: 'Device Preview Mask' },
            desc: {
              ko: '모바일 / PC / TV 마스크를 선택하면 해당 기기에서 보이지 않는 영역을 어둡게 가려 실제 크롭 상태를 즉시 확인할 수 있습니다.',
              en: 'Select Mobile, PC, or TV mask to dim areas outside that device’s viewport in real time.',
            },
          },
          {
            label: { ko: '눈금자 & 스마트 스냅', en: 'Rulers & Smart Snap' },
            desc: {
              ko: '개체를 이동할 때 안전영역 중앙선과 다른 개체 경계에 자동으로 자석처럼 맞춰집니다. 이동 중 Option(Alt) 또는 Cmd(Ctrl)를 누르면 스냅을 일시 해제합니다.',
              en: 'Objects magnetically snap to centerlines and other layers while dragging. Hold Option(Alt) or Cmd(Ctrl) to temporarily disable snapping.',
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
      ko: '단색·그라데이션·샘플 배경·내 이미지와 위치 이동',
      en: 'Solid, gradient, sample backgrounds, custom images & positioning',
    },
    lead: {
      ko: '우측 인스펙터의 [배경] 탭 또는 빈 캔버스를 클릭해 배너 전체의 분위기를 결정하는 배경을 설정할 수 있습니다.',
      en: 'Click an empty canvas area or open the Background section in the Right Inspector to set the overall mood of your banner.',
    },
    sections: [
      {
        id: 'bg-types',
        title: { ko: '4가지 배경 스타일', en: '4 Background Modes' },
        bullets: [
          {
            label: { ko: '단색 / 그라데이션', en: 'Solid / Gradient' },
            desc: {
              ko: '컬러 피커와 즐겨찾기 색상으로 깔끔한 단색 또는 각도 조절이 가능한 2색 그라데이션 배경을 만듭니다.',
              en: 'Create crisp solid colors or customizable angle two-tone gradients using the color picker and favorite swatches.',
            },
          },
          {
            label: { ko: '샘플 배경 갤러리', en: 'Sample Backgrounds' },
            desc: {
              ko: '고해상도 내장 샘플 배경을 클릭 한 번으로 적용해 빠르게 시안을 만들 수 있습니다.',
              en: 'Apply high-resolution bundled sample wallpapers in a single click.',
            },
          },
          {
            label: { ko: '내 이미지 배경', en: 'Custom Image Background' },
            desc: {
              ko: 'PC에 있는 사진 파일을 배경으로 불러온 뒤 확대/축소, 불투명도, 색감 보정을 적용할 수 있습니다.',
              en: 'Import your own photo as the background and fine-tune scale, opacity, and color adjustments.',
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
            en: 'Hold Cmd (macOS) or Ctrl (Windows) and drag on an empty area of the canvas to reposition the background image smoothly.',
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
    title: { ko: '텍스트 & 폰트 디자인', en: 'Text & Font Design' },
    shortDesc: {
      ko: '인라인 편집, 내장 한글 폰트·Google Fonts, 스타일 프리셋',
      en: 'Inline editing, bundled Korean fonts, Google Fonts & style presets',
    },
    lead: {
      ko: '유튜브 배너의 핵심인 채널명과 문구를 돋보이게 만드는 텍스트 편집 및 폰트 기능을 안내합니다.',
      en: 'Make your channel name and tagline stand out with rich typography, bundled fonts, and one-click text presets.',
    },
    sections: [
      {
        id: 'text-add-edit',
        title: { ko: '텍스트 추가 및 편집', en: 'Adding & Editing Text' },
        steps: [
          {
            title: { ko: '텍스트 배치', en: 'Place Text' },
            desc: {
              ko: '좌측 도구에서 텍스트(T)를 선택하고 캔버스를 클릭하거나, 우측 레이어 패널의 [글자] 버튼을 누르세요.',
              en: 'Select the Text tool (T) and click the canvas, or click [Text] in the Layers panel.',
            },
          },
          {
            title: { ko: '캔버스에서 바로 입력', en: 'Inline Editing' },
            desc: {
              ko: '텍스트 레이어를 더블클릭하면 캔버스 위에서 바로 문구를 수정할 수 있습니다. Cmd/Ctrl+Enter로 완료하고 Esc로 취소합니다.',
              en: 'Double-click any text layer to edit directly on the canvas. Press Cmd/Ctrl+Enter to finish or Esc to cancel.',
            },
          },
        ],
      },
      {
        id: 'fonts-presets',
        title: { ko: '폰트 선택 & 스타일 프리셋', en: 'Fonts & Style Presets' },
        bullets: [
          {
            label: { ko: '내장 폰트 & Google Fonts', en: 'Bundled Fonts & Google Fonts' },
            desc: {
              ko: '상업적 활용도가 높은 다양한 한글 폰트가 기본 내장되어 있으며, 폰트 선택 창에서 Google Fonts를 검색해 바로 다운로드할 수 있습니다.',
              en: 'Dozens of curated Korean & Latin fonts are built in, and you can search and download additional Google Fonts directly in the font picker.',
            },
          },
          {
            label: { ko: '원클릭 텍스트 프리셋', en: 'One-Click Text Presets' },
            desc: {
              ko: '화이트 볼드+그림자, 크림슨 배지 박스, 옐로우 외곽선, 네온 글로우, 골드 그라데이션 등 자주 쓰는 스타일을 한 번에 적용하고 나만의 프리셋으로 저장할 수 있습니다.',
              en: 'Apply ready-made styles (Bold Shadow, Crimson Badge, Yellow Outline, Neon Glow, Gold Gradient) and save your own custom presets.',
            },
          },
          {
            label: { ko: '세부 스타일링', en: 'Detailed Styling' },
            desc: {
              ko: '글자 크기, 자간, 행간, 외곽선(Stroke), 다중 그림자(Shadow), 배경 박스(둥근 모서리·여백)를 자유롭게 조절할 수 있습니다.',
              en: 'Fine-tune size, letter spacing, line height, outline stroke, drop shadow, and background pill padding/radius.',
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
    title: { ko: '이미지 편집 & AI 배경 제거', en: 'Image Editing & AI Background Removal' },
    shortDesc: {
      ko: '이미지 자르기, 색감·레벨·커브 보정, AI 누끼 따기',
      en: 'Cropping, color/levels/curves adjustments & AI background removal',
    },
    lead: {
      ko: '인물 사진이나 제품 이미지를 불러와 자르기, 색감 보정, 그리고 로컬 AI 배경 제거(누끼)까지 별도 프로그램 없이 한 번에 처리할 수 있습니다.',
      en: 'Import photos, crop, color-grade with filters/levels/curves, and remove backgrounds locally with AI—all inside ArtMaru.',
    },
    sections: [
      {
        id: 'image-import-adjust',
        title: { ko: '이미지 불러오기, 자르기 & 색감 보정', en: 'Import, Crop & Color Grading' },
        bullets: [
          {
            label: { ko: '불러오기 & 드래그 앤 드롭', en: 'Import & Drag-and-Drop' },
            desc: {
              ko: '상단 [이미지 불러오기] 버튼을 누르거나 Finder/탐색기에서 이미지 파일을 캔버스로 직접 끌어다 놓으세요.',
              en: 'Click [Import Image] in the top toolbar or drag image files directly onto the canvas.',
            },
          },
          {
            label: { ko: '자르기 (Crop) & 반전', en: 'Crop & Flip' },
            desc: {
              ko: '이미지를 선택한 뒤 좌측 자르기 도구로 원하는 영역만 남기거나, 우측 인스펙터에서 좌우/상하 반전을 적용합니다.',
              en: 'Use the Crop tool on the left rail to trim an image, or flip horizontally/vertically in the Right Inspector.',
            },
          },
          {
            label: { ko: '색감 프리셋 · 레벨 · 커브', en: 'Photo Presets, Levels & Curves' },
            desc: {
              ko: '비비드·시네마·빈티지·흑백 등 사진 필터와 밝기/대비/채도, 전문가용 레벨(Levels) 및 톤 커브(Curves) 보정을 지원합니다.',
              en: 'Apply filters (Vivid, Cinema, Vintage, B&W) plus brightness/contrast/saturation and pro Levels & Curves controls.',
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
              en: 'Pick Apple Vision (fast native macOS), local ONNX AI models (high precision), or Color-based removal.',
            },
          },
          {
            title: { ko: '브러시 정밀 보정 및 적용', en: 'Refine with Brush & Apply' },
            desc: {
              ko: '덜 지워진 부분이나 복원할 영역을 브러시([ / ] 키로 크기 조절)로 다듬고 경계 부드러움(Feather)을 조절한 뒤 적용합니다.',
              en: 'Refine edges with Restore/Erase brushes (resize with [ and ]) and adjust feathering before applying.',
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
    ],
  },
  {
    id: 'shapes-pen-brush',
    num: '06',
    icon: 'pen',
    title: { ko: '도형, 클립아트, 브러시 & 펜 도구', en: 'Shapes, Clipart, Brush & Pen Tool' },
    shortDesc: {
      ko: '도형 마스크, 클립아트, 붓 그리기, 마킹/올가미, 베지어 펜',
      en: 'Shape masks, clipart, brush, marquee/lasso & Bézier pen',
    },
    lead: {
      ko: '기본 도형과 클립아트부터 포토샵 스타일의 선택 영역(마킹·올가미)과 베지어 펜 도구까지 폭넓은 그래픽 도구를 제공합니다.',
      en: 'Go beyond basic shapes and clipart with Photoshop-style marquee/lasso selections and a full Bézier Pen tool.',
    },
    sections: [
      {
        id: 'shapes-clipart',
        title: { ko: '도형, 화살표 & 클립아트', en: 'Shapes, Arrows & Clipart' },
        bullets: [
          {
            label: { ko: '도형 & 이미지 마스크', en: 'Shapes & Image Mask' },
            desc: {
              ko: '사각형·원형·선·화살표·곡선 화살표를 그릴 수 있습니다. 도형 안에 사진을 채우는 [이미지 마스크] 기능으로 원형 프로필이나 배지 프레임을 쉽게 만들 수 있습니다.',
              en: 'Draw rectangles, ellipses, lines, and arrows. Use Shape Image Mask to frame photos cleanly inside circles or custom shapes.',
            },
          },
          {
            label: { ko: '클립아트 & 내 클립아트 등록', en: 'Clipart & Custom Uploads' },
            desc: {
              ko: '구독 버튼, 알림 종, SNS 아이콘, 배지 등 기본 클립아트를 제공하며 자주 쓰는 내 로고(SVG/PNG)를 등록해 재사용할 수 있습니다.',
              en: 'Insert subscribe badges, bells, and social icons, or upload your own SVG/PNG logos to My Clipart.',
            },
          },
          {
            label: { ko: '붓 그리기 (B)', en: 'Brush Drawing (B)' },
            desc: {
              ko: '자유롭게 손글씨나 하이라이트 선을 그립니다. [ / ] 키로 붓 크기를 즉시 조절할 수 있습니다.',
              en: 'Draw freehand highlights or strokes. Use [ and ] to resize the brush on the fly.',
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
            en: 'Select any region of an image with Rect/Ellipse Marquee or Freehand/Polygonal Lasso, then duplicate it to a new layer (Cmd/Ctrl+J), copy/paste, or delete it.',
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
              en: 'Press Enter on a closed path to cut out the image, or Cmd/Ctrl+Enter to convert the path into a marquee selection.',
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
    title: { ko: '레이어 관리 & 정렬', en: 'Layers & Alignment' },
    shortDesc: {
      ko: '레이어 순서·잠금·블렌드 모드, 다중 선택 및 8종 정렬',
      en: 'Stacking order, lock, blend modes, multi-select & 8 alignment tools',
    },
    lead: {
      ko: '복잡한 배너도 레이어 패널과 상단 정렬 도구를 활용하면 깔끔하고 균형 잡힌 디자인으로 정리할 수 있습니다.',
      en: 'Keep even complex banners tidy and balanced using the Layers panel and toolbar alignment controls.',
    },
    sections: [
      {
        id: 'layer-basics',
        title: { ko: '레이어 패널 활용', en: 'Using the Layers Panel' },
        bullets: [
          {
            label: { ko: '순서 변경 (드래그)', en: 'Reorder by Dragging' },
            desc: {
              ko: '목록 위쪽에 있는 레이어가 캔버스 앞쪽에 표시됩니다. 레이어 항목을 위아래로 끌어 순서를 바꿀 수 있습니다.',
              en: 'Higher layers in the list appear in front on the canvas. Drag layers up or down to change stacking order.',
            },
          },
          {
            label: { ko: '표시 숨김 · 잠금 · 복제', en: 'Visibility, Lock & Duplicate' },
            desc: {
              ko: '눈 아이콘으로 임시 숨김, 자물쇠 아이콘으로 실수 이동 방지가 가능합니다. 우클릭 메뉴에서 복제·배경으로 설정 등도 지원합니다.',
              en: 'Toggle the eye icon to hide, lock icon to prevent accidental moves, and right-click for quick actions like Duplicate or Set as Background.',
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
      {
        id: 'align-distribute',
        title: { ko: '다중 선택 & 8종 정렬·분배', en: 'Multi-Select & 8 Alignment Tools' },
        paragraphs: [
          {
            ko: '개체를 1개만 선택한 상태에서 상단 정렬 버튼을 누르면 캔버스(2560×1440) 기준으로 정렬됩니다. Shift 또는 Cmd/Ctrl 클릭으로 2개 이상을 선택하면 선택한 개체들끼리 정렬 및 균등 분배할 수 있습니다.',
            en: 'With 1 object selected, top toolbar alignment buttons align relative to the 2560×1440 canvas. Select 2+ objects (Shift/Cmd/Ctrl+click) to align or distribute them relative to each other.',
          },
        ],
        shortcuts: [
          { keys: ['MOD', 'J'], desc: { ko: '선택한 레이어 복제', en: 'Duplicate selected layer(s)' } },
          { keys: ['ALT', '드래그'], desc: { ko: '개체 복제하며 이동', en: 'Duplicate while dragging' } },
          { keys: ['← ↑ → ↓'], desc: { ko: '1px 미세 이동 (Shift 함께 10px)', en: 'Nudge 1px (10px with Shift)' } },
        ],
      },
    ],
  },
  {
    id: 'preview-export',
    num: '08',
    icon: 'download',
    title: { ko: '미리보기, 내보내기 & FAQ', en: 'Preview, Export & FAQ' },
    shortDesc: {
      ko: '유튜브 채널 미리보기, JPG/PNG 저장(6MB 팁), 자주 묻는 질문',
      en: 'YouTube channel preview, JPG/PNG export (6MB tip) & FAQ',
    },
    lead: {
      ko: '완성한 배너를 실제 유튜브 채널 화면에서 어떻게 보이는지 최종 점검하고, 최적의 화질과 용량으로 내보내는 방법을 안내합니다.',
      en: 'Preview how your banner looks inside a real YouTube channel layout and export with optimal quality and file size.',
    },
    sections: [
      {
        id: 'youtube-preview',
        title: { ko: '유튜브 채널 미리보기 & 전체화면 보기', en: 'YouTube Channel & Fullscreen Preview' },
        bullets: [
          {
            label: { ko: '유튜브 미리보기', en: 'YouTube Preview' },
            desc: {
              ko: '상단 툴바의 미리보기 버튼을 누르면 실제 유튜브 모바일·데스크톱·TV 채널 헤더에 적용된 모습을 라이트/다크 모드로 확인할 수 있습니다.',
              en: 'Click Preview in the top toolbar to see your banner inside realistic Mobile, Desktop, and TV YouTube channel headers.',
            },
          },
          {
            label: { ko: '전체화면 미리보기', en: 'Fullscreen Preview' },
            desc: {
              ko: '가이드선과 UI를 모두 숨기고 2560×1440 완성본만 전체화면으로 검토할 수 있습니다. (Esc로 닫기)',
              en: 'Inspect your clean 2560×1440 artwork fullscreen without UI overlays (press Esc to close).',
            },
          },
        ],
      },
      {
        id: 'export-tips',
        title: { ko: '이미지 내보내기 (JPG / PNG)', en: 'Exporting Images (JPG / PNG)' },
        steps: [
          {
            title: { ko: '포맷 및 품질 선택', en: 'Choose Format & Quality' },
            desc: {
              ko: '상단 [내보내기]를 클릭해 JPG 또는 PNG 포맷을 선택합니다. 사진이 많은 배너는 JPG(품질 90~95%)가 선명하면서 용량이 작아 추천됩니다.',
              en: 'Click [Export] and choose JPG or PNG. For photo-rich banners, JPG at 90–95% quality gives great sharpness at smaller file size.',
            },
          },
          {
            title: { ko: '예상 용량 확인 후 저장', en: 'Check File Size & Save' },
            desc: {
              ko: '유튜브 스튜디오의 배너 업로드 최대 용량은 6MB입니다. 예상 파일 크기가 6MB를 넘으면 JPG 품질을 약간 낮춰 저장하세요.',
              en: 'YouTube Studio limits banner uploads to 6MB. If PNG exceeds 6MB, switch to JPG or lower JPG quality slightly.',
            },
          },
        ],
        callout: {
          kind: 'warn',
          title: { ko: '유튜브 업로드 권장 규격', en: 'YouTube Upload Requirements' },
          body: {
            ko: '해상도 2560 × 1440 px, 파일 크기 6MB 이하 (JPG 또는 PNG). 아트마루는 기본 해상도가 2560×1440으로 고정되어 있어 별도 리사이즈가 필요 없습니다.',
            en: 'Resolution: 2560 × 1440 px, max file size: 6MB (JPG or PNG). ArtMaru exports at 2560×1440 automatically.',
          },
        },
      },
      {
        id: 'faq',
        title: { ko: '자주 묻는 질문 (FAQ)', en: 'Frequently Asked Questions' },
        bullets: [
          {
            label: { ko: 'Q. 작업 파일이나 이미지가 외부 서버에 저장되나요?', en: 'Q. Are my files or images uploaded anywhere?' },
            desc: {
              ko: '아니요. 아트마루는 100% 로컬 전용 앱으로, 모든 프로젝트·이미지·AI 배경 제거 작업은 사용자 기기 내부에서만 처리됩니다.',
              en: 'No. ArtMaru is 100% local-only—all projects, images, and AI background removals stay strictly on your device.',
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
