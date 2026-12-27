import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  defaultAdjustments,
  defaultBorder,
  defaultShadow,
  type BannerDocument,
  type CanvasLayer,
  type TextStyleConfig,
} from '../../types/editor';

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2));

export const svgLayer = (
  name: string,
  x: number,
  y: number,
  w: number,
  h: number,
  svgBody: string,
  vw = w,
  vh = h
): CanvasLayer => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}" width="${vw}" height="${vh}">${svgBody}</svg>`;
  return {
    id: uid(),
    name,
    type: 'image',
    visible: true,
    locked: false,
    opacity: 1,
    blendMode: 'source-over',
    x,
    y,
    width: w,
    height: h,
    rotation: 0,
    props: {
      src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
      naturalWidth: vw,
      naturalHeight: vh,
      flipX: false,
      flipY: false,
      crop: { x: 0, y: 0, w: 1, h: 1 },
      border: defaultBorder(),
      shadow: defaultShadow(),
      adjustments: defaultAdjustments(),
    },
  };
};

export const baseTextStyle = (overrides: Partial<TextStyleConfig>): TextStyleConfig => ({
  fontFamily: 'Noto Sans KR',
  fontDisplayName: 'Noto Sans KR',
  fontSource: 'system',
  fontSize: 64,
  fontWeight: 700,
  italic: false,
  color: '#FFFFFF',
  useGradient: false,
  gradientColorEnd: '#FFFFFF',
  gradientAngle: 90,
  align: 'left',
  letterSpacing: 0,
  lineHeight: 1.2,
  strokeEnabled: false,
  strokeColor: '#000000',
  strokeWidth: 4,
  shadowEnabled: false,
  shadowMode: 'directional',
  shadowColor: 'rgba(0,0,0,0.6)',
  shadowOpacity: 0.6,
  shadowDistance: 6,
  shadowSize: 0,
  shadowAngle: 45,
  shadowBlur: 16,
  shadowOffsetX: 4,
  shadowOffsetY: 4,
  boxEnabled: false,
  boxColor: '#E62E2D',
  boxPaddingX: 26,
  boxPaddingY: 12,
  boxRadius: 10,
  boxBorderEnabled: false,
  boxBorderColor: '#FFFFFF',
  boxBorderWidth: 2,
  ...overrides,
});

export const textLayer = (
  name: string,
  text: string,
  x: number,
  y: number,
  w: number,
  h: number,
  style: Partial<TextStyleConfig>,
  rotation = 0
): CanvasLayer => ({
  id: uid(),
  name,
  type: 'text',
  visible: true,
  locked: false,
  opacity: 1,
  blendMode: 'source-over',
  x,
  y,
  width: w,
  height: h,
  rotation,
  props: { text, presetId: 'none', style: baseTextStyle(style) },
});

export const rectLayer = (
  name: string,
  x: number,
  y: number,
  w: number,
  h: number,
  fillColor: string,
  cornerRadius = 0,
  strokeColor = '#FFFFFF',
  strokeWidth = 0,
  dashed = false,
  rotation = 0
): CanvasLayer => ({
  id: uid(),
  name,
  type: 'shape',
  visible: true,
  locked: false,
  opacity: 1,
  blendMode: 'source-over',
  x,
  y,
  width: w,
  height: h,
  rotation,
  props: {
    kind: 'rectangle',
    fillColor,
    fillEnabled: fillColor !== 'transparent',
    strokeColor,
    strokeWidth,
    dashed,
    cornerRadius,
    arrowStart: 'butt',
    arrowEnd: 'none',
    shadow: defaultShadow(),
  },
});

export const circleLayer = (
  name: string,
  x: number,
  y: number,
  size: number,
  fillColor: string,
  strokeColor = '#FFFFFF',
  strokeWidth = 0,
  dashed = false
): CanvasLayer => ({
  id: uid(),
  name,
  type: 'shape',
  visible: true,
  locked: false,
  opacity: 1,
  blendMode: 'source-over',
  x,
  y,
  width: size,
  height: size,
  rotation: 0,
  props: {
    kind: 'ellipse',
    fillColor,
    fillEnabled: fillColor !== 'transparent',
    strokeColor,
    strokeWidth,
    dashed,
    cornerRadius: 0,
    arrowStart: 'butt',
    arrowEnd: 'none',
    shadow: defaultShadow(),
  },
});

export const makeDoc = (
  name: string,
  background: BannerDocument['background'],
  layers: CanvasLayer[]
): BannerDocument => ({
  version: 1,
  name,
  width: CANVAS_WIDTH,
  height: CANVAS_HEIGHT,
  background,
  layers,
  updatedAt: new Date().toISOString(),
});

export const f = (family: string, displayName: string) => ({
  fontFamily: family,
  fontDisplayName: displayName,
  fontSource: 'embedded' as const,
});
