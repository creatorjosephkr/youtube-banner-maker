export const CANVAS_WIDTH = 2560;
export const CANVAS_HEIGHT = 1440;
export const PROFILE_CANVAS_SIZE = 800;

// Official YouTube banner safe zones on a 2560x1440 canvas
export const SAFE_ZONES = {
  allDevices: { x: 507, y: 508.5, width: 1546, height: 423, label: '모든 기기 안전영역 (1546×423)' },
  tablet: { x: 352.5, y: 508.5, width: 1855, height: 423, label: '태블릿 영역 (1855×423)' },
  desktop: { x: 0, y: 508.5, width: 2560, height: 423, label: '데스크톱 영역 (2560×423)' },
  tv: { x: 0, y: 0, width: 2560, height: 1440, label: 'TV 전체 영역 (2560×1440)' },
  desktopLinks: { x: 1840, y: 845, width: 700, height: 75, label: '데스크톱 채널 링크 예상 위치' },
} as const;

export const YOUTUBE_MAX_BYTES = 6 * 1024 * 1024; // 6MB
export const YOUTUBE_PROFILE_MAX_BYTES = 4 * 1024 * 1024; // 4MB

export type ToolMode =
  | 'select'
  | 'hand'
  | 'crop'
  | 'marqueeRect'
  | 'marqueeEllipse'
  | 'lasso'
  | 'polygonalLasso'
  | 'pen'
  | 'penAddAnchor'
  | 'penDeleteAnchor'
  | 'penConvertPoint'
  | 'rectangle'
  | 'ellipse'
  | 'triangle'
  | 'star'
  | 'line'
  | 'polyline'
  | 'arrow'
  | 'curvedArrow'
  | 'brush'
  | 'text'
  | 'image'
  | 'clipart';

export interface PenNode {
  x: number;
  y: number;
  inX: number;
  inY: number;
  outX: number;
  outY: number;
  smooth: boolean;
}

export type MarqueeCombineOp = 'add' | 'subtract';

export type MarqueeShape =
  | { kind: 'rect'; x: number; y: number; w: number; h: number; radius: number }
  | { kind: 'ellipse'; x: number; y: number; w: number; h: number }
  | { kind: 'polygon'; points: Point[] };

export type MarqueeSelection = MarqueeShape & {
  ops?: { op: MarqueeCombineOp; shape: MarqueeShape }[];
};

export type ShapeKind =
  | 'rectangle'
  | 'ellipse'
  | 'triangle'
  | 'star'
  | 'line'
  | 'polyline'
  | 'arrow'
  | 'curvedArrow'
  | 'arrowStamp'
  | 'brush';
export type ArrowStartStyle = 'butt' | 'round' | 'dot' | 'triangle' | 'open' | 'diamond';
export type LineStyle = 'solid' | 'dashed' | 'dotted' | 'dashDot';
export type BrushStyle =
  | 'round'
  | 'ink'
  | 'calligraphy'
  | 'marker'
  | 'charcoal'
  | 'chalk'
  | 'airbrush'
  | 'dotted'
  | 'scatter';
export type StrokeAlign = 'inside' | 'center' | 'outside';
export type ArrowEndStyle =
  | 'triangle'
  | 'open'
  | 'diamond'
  | 'dot'
  | 'openHalfTop'
  | 'openHalfBottom'
  | 'none';
export type BlendMode =
  | 'source-over'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'soft-light'
  | 'hard-light';

export interface Point {
  x: number;
  y: number;
}

export interface ChannelLevels {
  inputBlack: number;   // 0..255
  gamma: number;        // 0.1..4.0
  inputWhite: number;   // 0..255
  outputBlack: number;  // 0..255
  outputWhite: number;  // 0..255
}

export interface LevelsParams {
  enabled: boolean;
  rgb: ChannelLevels;
  r: ChannelLevels;
  g: ChannelLevels;
  b: ChannelLevels;
}

export interface CurvesParams {
  enabled: boolean;
  rgb: Point[]; // normalized 0..1 sorted by x
  r: Point[];
  g: Point[];
  b: Point[];
}

export interface BasicAdjustments {
  brightness: number;  // -100..100
  contrast: number;    // -100..100
  saturation: number;  // -100..100
  hue: number;         // -180..180
  temperature: number; // -100..100
  blur: number;        // 0..40 px
  vignette: number;    // 0..100
  levels: LevelsParams;
  curves: CurvesParams;
}

export interface BorderStyle {
  enabled: boolean;
  color: string;
  width: number;
  dashed: boolean;
  radius: number;
}

export interface ShadowStyle {
  enabled: boolean;
  mode: 'ambient' | 'directional';
  color: string;
  opacity?: number; // 0..1 active opacity fallback
  blur: number;
  spread?: number; // px shadow expansion (크기)
  distance: number;
  angle: number; // degrees: 0 = right, 90 = down, 180 = left, 270 = up
  directionalOpacity?: number;
  directionalBlur?: number;
  directionalSpread?: number;
  ambientOpacity?: number;
  ambientBlur?: number;
  ambientSpread?: number;
  // Z-axis tilt (그림자 Z축 기울기)
  tiltEnabled?: boolean;
  tiltX?: number; // -80..80 (좌/우 기울기)
  tiltY?: number; // -80..80 (앞/뒤 기울기: + 뒤로, - 앞으로)
  tiltScale?: number; // 0.2..2.0 (그림자 길이 스케일)
  tiltGradientEnabled?: boolean; // 선형 그라데이션 적용 여부
  tiltGradientStart?: number; // 0..100% 시작 투명도 (개체 가까운 쪽)
  tiltGradientEnd?: number; // 0..100% 끝 투명도 (개체 먼 쪽)
  tiltGradientColorEnd?: string; // 선택적 끝 색상
  tiltBlurFalloff?: number; // 0..60px 멀어질수록 추가 흐림
  tiltPivotX?: number; // 0..100% 중심점 X (기본 50)
  tiltPivotY?: number; // 0..100% 중심점 Y (기본 100, 하단 중간)
  tiltOffsetX?: number; // px Z축 그림자 위치 X 오프셋
  tiltOffsetY?: number; // px Z축 그림자 위치 Y 오프셋
  tiltSpreadStart?: number; // 0.2..3.0 원근감 시작 지점(중심점) 폭 배율 (기본 1.0)
  tiltSpread?: number; // 0.2..3.0 원근감 끝 지점(반대편) 폭 배율 (기본 1.0)
}

export interface CropRect {
  x: number; // 0..1 normalized
  y: number;
  w: number;
  h: number;
}

export interface ImageLayerProps {
  src: string; // data URL
  naturalWidth: number;
  naturalHeight: number;
  flipX: boolean;
  flipY: boolean;
  crop: CropRect;
  border: BorderStyle;
  shadow: ShadowStyle;
  adjustments: BasicAdjustments;
}

export interface ShapeImageAdjustments {
  colorMode: 'color' | 'bw';
  shadows: number;    // -100..100 (어두운 영역 보정)
  highlights: number; // -100..100 (밝은 영역 보정)
  brightness: number; // -100..100 (전체 밝기 보정)
  saturation: number; // -100..100 (색농도 보정)
  sharpness: number;  // 0..100 (선명도 보정)
  presetId: string;   // 'none' or preset id
}

export interface ShapeImageFill {
  src: string;
  naturalWidth: number;
  naturalHeight: number;
  scale: number;     // 1 = cover fit to shape
  offsetX: number;   // center offset normalized to shape width
  offsetY: number;   // center offset normalized to shape height
  rotation?: number; // degrees (-180..180)
  adjustments?: ShapeImageAdjustments;
}

export const defaultShapeImageAdjustments = (): ShapeImageAdjustments => ({
  colorMode: 'color',
  shadows: 0,
  highlights: 0,
  brightness: 0,
  saturation: 0,
  sharpness: 0,
  presetId: 'none',
});

export type GradientKind = 'linear' | 'radial' | 'rainbow';

export interface GradientStop {
  id: string;
  color: string;
  opacity: number;  // 0..1
  position: number; // 0..100
  offset?: number;  // perpendicular curve offset (-1.2..1.2, default 0)
}

export interface GradientConfig {
  enabled: boolean;
  type: GradientKind;
  angle: number; // 0..360
  centerX?: number; // 0..1 normalized (default 0.5)
  centerY?: number; // 0..1 normalized (default 0.5)
  stops: GradientStop[];
}

export interface ShapeLayerProps {
  kind: ShapeKind;
  fillColor: string;
  fillEnabled: boolean;
  fillOpacity?: number;
  fillGradient?: GradientConfig;
  imageFill?: ShapeImageFill | null;
  strokeColor: string;
  strokeWidth: number;
  strokeOpacity?: number;
  strokeGradient?: GradientConfig;
  strokeAlign?: StrokeAlign;
  dashed: boolean;
  lineStyle?: LineStyle;
  cornerRadius: number;
  arrowStart: ArrowStartStyle;
  arrowEnd: ArrowEndStyle;
  points?: Point[];       // for polyline / line / arrow / curvedArrow / brush
  curveControl?: Point;   // quadratic/bezier control point in canvas coords
  brushSoftness?: number; // 0..1 softness for brush strokes
  brushStyle?: BrushStyle; // brush nib/texture preset
  sides?: number;         // polygon/triangle vertex count (3..24) or star point count (3..24)
  starInnerRatio?: number; // inner valley radius ratio for star (0.1..0.95)
  starOuterRatio?: number; // outer vertex distance ratio from center for star (0.1..2.0, default 1.0)
  starInnerRadius?: number; // optional separate corner radius for star inner valleys (defaults to cornerRadius)
  centerOffsetX?: number; // normalized center offset -0.8..0.8 for distorted polygon/star
  centerOffsetY?: number; // normalized center offset -0.8..0.8 for distorted polygon/star
  arcStartAngle?: number; // ellipse arc start angle in degrees (default 0)
  arcSweepAngle?: number; // ellipse arc sweep angle in degrees (1..360, default 360)
  arcInnerRatio?: number; // ellipse inner hole / donut ratio (0..0.95, default 0)
  stampIcon?: string;     // Lucide arrow icon id for arrowStamp
  stampBgEnabled?: boolean;
  stampBgColor?: string;
  stampBgShape?: 'circle' | 'rounded';
  shadow: ShadowStyle;
}

export type GradientEditTarget = 'fill' | 'stroke' | 'stroke-1' | 'stroke-2';

export interface TextStrokeItem {
  enabled?: boolean;
  color: string;
  width: number;
  opacity?: number; // 0..1
  gradient?: GradientConfig;
}

export interface TextStyleConfig {
  fontFamily: string;
  fontDisplayName: string;
  fontSource: 'embedded' | 'google' | 'system';
  fontSize: number;
  fontWeight: number;
  italic: boolean;
  color: string;
  colorOpacity?: number; // 0..1
  useGradient: boolean;
  gradientColorEnd: string;
  gradientAngle: number;
  fillGradient?: GradientConfig;
  align: 'left' | 'center' | 'right' | 'justify';
  letterSpacing: number;
  lineHeight: number;
  strokeEnabled: boolean;
  strokeColor: string;
  strokeWidth: number;
  strokeOpacity?: number; // 0..1
  strokeGradient?: GradientConfig;
  extraStrokes?: TextStrokeItem[]; // up to 2 additional outer strokes (max 3 total)
  shadowEnabled: boolean;
  shadowMode?: 'directional' | 'ambient';
  shadowColor: string;
  shadowOpacity?: number;  // 0..1
  shadowDistance?: number; // px (거리: directional offset distance)
  shadowSize?: number;     // px (크기: shadow spread/expansion)
  shadowAngle?: number;    // degrees 0..360 (방향: directional angle)
  shadowBlur: number;      // px (퍼짐 정도)
  shadowOffsetX: number;
  shadowOffsetY: number;
  boxEnabled: boolean;
  boxColor: string;
  boxOpacity?: number; // 0..1
  boxPaddingX: number;
  boxPaddingY: number;
  boxTextOffsetY?: number; // px (배경 박스 내 텍스트 세로 미세 조절)
  boxRadius: number;
  boxBorderEnabled: boolean;
  boxBorderColor: string;
  boxBorderWidth: number;
  boxBorderStyle?: 'solid' | 'dashed' | 'dotted';
  boxBorderOpacity?: number; // 0..1
  boxBorderPosition?: 'inside' | 'center' | 'outside';
}

export interface TextDistortCorners {
  nw: Point; // normalized offset relative to (width, height) from default (-w/2, -h/2)
  ne: Point; // normalized offset relative to (width, height) from default (+w/2, -h/2)
  se: Point; // normalized offset relative to (width, height) from default (+w/2, +h/2)
  sw: Point; // normalized offset relative to (width, height) from default (-w/2, +h/2)
}

export interface TextLayerProps {
  text: string;
  presetId: string; // 'none' or preset id
  style: TextStyleConfig;
  distort?: TextDistortCorners | null;
  autoWrap?: boolean;
}

export interface ClipartLayerProps {
  clipartId: string;
  name: string;
  format: 'svg' | 'png';
  src: string; // data URL (svg or png)
  tintEnabled: boolean;
  tintColor: string;
  flipX: boolean;
  flipY: boolean;
  shadow: ShadowStyle;
}

export interface BaseLayer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  opacity: number; // 0..1
  blendMode: BlendMode;
  groupId?: string | null;
  clipMaskId?: string | null;
  isClipMaskBase?: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number; // degrees
}

export type CanvasLayer =
  | (BaseLayer & { type: 'image'; props: ImageLayerProps })
  | (BaseLayer & { type: 'shape'; props: ShapeLayerProps })
  | (BaseLayer & { type: 'text'; props: TextLayerProps })
  | (BaseLayer & { type: 'clipart'; props: ClipartLayerProps });

export interface CanvasBackgroundImage {
  src: string;
  name: string;
  naturalWidth: number;
  naturalHeight: number;
  scale: number;    // 1 = cover fit to 2560x1440 preserving aspect ratio
  offsetX: number;  // px offset from canvas center
  offsetY: number;  // px offset from canvas center
  rotation?: number; // degrees (-180..180)
  flipX?: boolean;
  flipY?: boolean;
  crop?: CropRect;
  border?: BorderStyle;
  shadow?: ShadowStyle;
  adjustments?: BasicAdjustments;
  photoAdjustments?: ShapeImageAdjustments;
  opacity?: number;
  bgColor?: string;
  blendMode?: BlendMode;
  origBounds?: { x: number; y: number; width: number; height: number; rotation: number };
}

export interface CanvasBackground {
  mode: 'solid' | 'gradient' | 'image' | 'transparent';
  color1: string;
  color2: string;
  gradientAngle: number;
  image?: CanvasBackgroundImage | null;
}

export interface BannerDocument {
  version: number;
  name: string;
  width: number;
  height: number;
  documentKind?: 'banner' | 'profile';
  background: CanvasBackground;
  layers: CanvasLayer[];
  updatedAt: string;
}

export function isProfileDocument(doc: Pick<BannerDocument, 'documentKind' | 'width' | 'height'>): boolean {
  return doc.documentKind === 'profile' || (doc.width === doc.height && doc.width > 0);
}

export interface SafeZoneOptions {
  enabled: boolean;
  showAllDevices: boolean;
  showTablet: boolean;
  showDesktop: boolean;
  showTv: boolean;
  showDesktopLinks: boolean;
  overlayOpacity: number; // 0..0.9
  guideOpacity?: number;  // 0..1 (safety zone lines & labels opacity)
  guideShadow?: boolean;  // outline & drop-shadow effect on safe zone guides (default false)
  previewDevice: 'none' | 'mobile' | 'desktop' | 'tv';
  showRulers: boolean;
  snapEnabled: boolean;
}

export interface TextPreset {
  id: string;
  name: string;
  isBuiltin: boolean;
  style: Partial<TextStyleConfig>;
}

export interface FontItem {
  id: string;
  family: string;
  displayName: string;
  familyName: string;
  weightLabel: string;
  supportedWeights?: number[];
  isVariable?: boolean;
  category: string;
  fileName: string;
  path: string;
  source: 'embedded' | 'google';
  format: string;
}

export interface FontCategory {
  name: string;
  fonts: FontItem[];
}

export interface ClipartItem {
  id: string;
  name: string;
  category: string;
  format: 'svg' | 'png';
  src: string;
  isCustom: boolean;
}

export interface RecentProjectEntry {
  path: string;
  name: string;
  updatedAt: string;
  thumbnailDataUrl?: string | null;
  documentKind?: 'banner' | 'profile';
}

export type AppLanguage = 'ko' | 'en';

export type AiImageProvider =
  | 'pollinations'
  | 'openai'
  | 'gemini'
  | 'gemini_paid'
  | 'stability'
  | 'muse_cli';

export type AiImageAspect = '16:9' | '3:2' | '1:1' | '4:3' | '2:3' | '9:16';

export interface AiImageSettings {
  provider: AiImageProvider;
  openaiApiKey?: string;
  openaiModel?: string;
  geminiApiKey?: string;
  geminiModel?: string;
  geminiPaidApiKey?: string;
  geminiPaidModel?: string;
  stabilityApiKey?: string;
  pollinationsApiKey?: string;
  museCliPath?: string;
  museCliArgs?: string;
  museBrowserAuth?: boolean;
  museBrowser?: 'default' | 'chrome' | 'safari' | 'edge' | 'firefox';
  museInstallPackage?: string;
  aspectRatio?: AiImageAspect;
}

export interface AppSettings {
  theme: 'light' | 'dark';
  language?: AppLanguage;
  defaultProjectFolder: string;
  defaultCanvasColor?: string;
  autoSaveEnabled: boolean;
  autoSaveIntervalSec: number;
  favoriteColors: string[];
  recentProjects: RecentProjectEntry[];
  textPresets: TextPreset[];
  defaultExportFormat: 'jpg' | 'png';
  defaultJpgQuality: number;
  rembgApiKey?: string;
  aiImage?: AiImageSettings;
}

export const defaultChannelLevels = (): ChannelLevels => ({
  inputBlack: 0,
  gamma: 1,
  inputWhite: 255,
  outputBlack: 0,
  outputWhite: 255,
});

export const defaultAdjustments = (): BasicAdjustments => ({
  brightness: 0,
  contrast: 0,
  saturation: 0,
  hue: 0,
  temperature: 0,
  blur: 0,
  vignette: 0,
  levels: {
    enabled: false,
    rgb: defaultChannelLevels(),
    r: defaultChannelLevels(),
    g: defaultChannelLevels(),
    b: defaultChannelLevels(),
  },
  curves: {
    enabled: false,
    rgb: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
    r: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
    g: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
    b: [{ x: 0, y: 0 }, { x: 1, y: 1 }],
  },
});

export const defaultBorder = (): BorderStyle => ({
  enabled: false,
  color: '#FFFFFF',
  width: 6,
  dashed: false,
  radius: 0,
});

export const defaultShadow = (): ShadowStyle => ({
  enabled: false,
  mode: 'directional',
  color: 'rgba(0,0,0,0.55)',
  blur: 18,
  distance: 10,
  angle: 135,
});

export const createEmptyDocument = (name = '새 배너'): BannerDocument => ({
  version: 1,
  name,
  width: CANVAS_WIDTH,
  height: CANVAS_HEIGHT,
  background: {
    mode: 'gradient',
    color1: '#141419',
    color2: '#271216',
    gradientAngle: 135,
  },
  layers: [],
  updatedAt: new Date().toISOString(),
});
