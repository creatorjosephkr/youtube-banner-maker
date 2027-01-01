import React, { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  ChevronDown,
  ChevronUp,
  FlipHorizontal,
  FlipVertical,
  Group,
  Image as ImageIcon,
  ImageMinus,
  ImagePlus,
  Italic,
  Layers,
  Maximize,
  PenTool,
  Plus,
  RotateCcw,
  RotateCw,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Ungroup,
} from 'lucide-react';
import { BUILTIN_TEXT_PRESETS } from '../data/defaultPresets';
import { TYPOGRAPHY_PRESETS, getAllTypographyPresetFontFamilies } from '../data/typographyPresets';
import { ARROW_STAMPS } from '../data/arrowStamps';
import { BRUSH_STYLES, drawBrushStroke } from '../utils/brush';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  defaultAdjustments,
  defaultShapeImageAdjustments,
  type ArrowEndStyle,
  type ArrowStartStyle,
  type BannerDocument,
  type BrushStyle,
  type CanvasLayer,
  type GradientEditTarget,
  type LineStyle,
  type ShapeImageAdjustments,
  type TextPreset,
  type TextStrokeItem,
  type TextStyleConfig,
} from '../types/editor';
import { PHOTO_COLOR_PRESETS } from '../utils/shapeImageAdjust';
import { computeAutoTextBounds, resolveTextShadow } from '../utils/canvasRender';
import { extractSvgPalette, isSvgDataUrl, recolorSvgAllColors, recolorSvgDataUrl } from '../utils/svgVector';
import {
  FONT_WEIGHT_LABELS,
  ensureFontLoaded,
  getFontSupportedWeights,
  normalizeWeightForFont,
} from '../utils/fontLoader';
import { parseColor, rgbaToCss, rgbaToHex } from '../utils/color';
import { ColorPickerButton } from './PhotoshopColorPicker';
import { GradientEditor } from './GradientEditor';
import { buildCssGradient, getNormalizedTextFillGradientForEditor } from '../utils/gradient';
import { EditableNumberInput, EditableTextInput } from './EditableInputs';
import { LayersPanel } from './LayersPanel';
import { LevelsCurvesPanel } from './LevelsCurvesPanel';
import { FontDropdown } from './FontDropdown';
import { ShadowEditor } from './ShadowEditor';
import { getPhotoPresetName, getPresetDisplayName, useI18n } from '../i18n';
import type { FontCategory } from '../types/editor';

export type InspectorTab = 'props' | 'bg' | 'adjust' | 'text' | 'layers';

interface RightInspectorProps {
  tab: InspectorTab;
  onChangeTab: (t: InspectorTab) => void;
  doc: BannerDocument;
  activeTool: string;
  brushColor: string;
  brushSize: number;
  brushSoftness: number;
  brushStyle: BrushStyle;
  onChangeBrush: (patch: { color?: string; size?: number; softness?: number; style?: BrushStyle }) => void;
  arrowDefaults: {
    strokeColor: string;
    strokeWidth: number;
    dashed: boolean;
    arrowStart: ArrowStartStyle;
    arrowEnd: ArrowEndStyle;
  };
  onChangeArrowDefaults: (patch: Partial<{
    strokeColor: string;
    strokeWidth: number;
    dashed: boolean;
    arrowStart: ArrowStartStyle;
    arrowEnd: ArrowEndStyle;
  }>) => void;
  textDefaults: TextStyleConfig;
  textDefaultPresetId: string;
  onChangeTextDefaults: (patch: Partial<TextStyleConfig>, presetId?: string) => void;
  pendingStampId?: string | null;
  onSelectPendingStamp?: (stampId: string | null) => void;
  selectedIds: string[];
  favoriteColors: string[];
  userTextPresets: TextPreset[];
  onAddFavoriteColor: (c: string) => void;
  onRemoveFavoriteColor: (c: string) => void;
  onUpdateBackground: (bg: BannerDocument['background'], commit?: boolean) => void;
  onImportBackgroundImage: () => void;
  onOpenSampleBg: () => void;
  onSetAsBackground: (id: string) => void;
  onRemoveFromBackground: () => void;
  onDeleteBackground: () => void;
  onGroupSelected?: () => void;
  onUngroupSelected?: () => void;
  onSetClippingMask?: () => void;
  onReleaseClippingMask?: () => void;
  onSelectLayers: (ids: string[]) => void;
  onUpdateLayer: (id: string, patch: Partial<CanvasLayer>, commit?: boolean) => void;
  onDuplicateLayer: (id: string) => void;
  onDeleteLayer: (id: string) => void;
  onMoveLayerOrder: (id: string, dir: 'up' | 'down' | 'top' | 'bottom') => void;
  onReorderLayers: (fromId: string, toId: string) => void;
  onAlignLayers: (mode: 'left' | 'centerX' | 'right' | 'top' | 'centerY' | 'bottom') => void;
  onAddLayer: (kind: 'image' | 'text' | 'shape' | 'brush') => void;
  embeddedFonts: FontCategory[];
  onPreviewFont: (family: string, displayName: string, source: 'embedded' | 'google' | 'system') => void;
  onCommitFont: (family: string, displayName: string, source: 'embedded' | 'google' | 'system') => void;
  onCancelFontPreview: () => void;
  onDownloadGoogleFont: (family: string) => Promise<void>;
  onDeleteGoogleFont?: (family: string) => Promise<void>;
  onOpenBgRemove: () => void;
  onOpenShapeImage: () => void;
  onOpenVectorEdit?: (layerId: string) => void;
  onDecomposeSvg?: (layerId: string) => void;
  onInsertTypographyPreset: (presetId: string) => void;
  activeTypoPreviewId?: string | null;
  onInsertArrowStamp: (stampId: string) => void;
  onSaveTextPreset: (name: string, style: TextPreset['style']) => void;
  onDeleteTextPreset: (id: string) => void;
  marqueeRadius?: number;
  onChangeMarqueeRadius?: (radius: number) => void;
  hasMarquee?: boolean;
  marqueeKind?: 'rect' | 'ellipse' | 'polygon' | null;
  onCopyMarquee?: () => void;
  onDeleteMarquee?: () => void;
  onDuplicateMarqueeToLayer?: () => void;
  onClearMarquee?: () => void;
  radialCenterEdit?: { layerId: string; target: GradientEditTarget } | null;
  onToggleRadialCenter?: (layerId: string, target: GradientEditTarget) => void;
  rainbowStopsEdit?: { layerId: string; target: GradientEditTarget } | null;
  onToggleRainbowStops?: (layerId: string, target: GradientEditTarget) => void;
  onActivateRainbowStops?: (layerId: string, target: GradientEditTarget) => void;
}

const BrushPreviewCanvas: React.FC<{ style: BrushStyle; active: boolean }> = ({ style, active }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = 72;
    const h = 24;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const color = active
      ? getComputedStyle(document.documentElement).getPropertyValue('--accent-text').trim() || '#FFFFFF'
      : getComputedStyle(document.documentElement).getPropertyValue('--text-primary').trim() || '#E2E8F0';
    const pts = [
      { x: 7, y: 15 },
      { x: 22, y: 7 },
      { x: 38, y: 17 },
      { x: 52, y: 8 },
      { x: 65, y: 14 },
    ];
    drawBrushStroke(ctx, pts, {
      style,
      strokeWidth: style === 'dotted' ? 5.5 : style === 'scatter' ? 4.5 : style === 'airbrush' ? 6 : 6.5,
      softness: style === 'airbrush' ? 0.55 : style === 'round' ? 0.1 : 0.08,
      paint: color,
    });
  }, [style, active]);
  return <canvas ref={ref} style={{ width: 72, height: 24, display: 'block' }} />;
};

const BrushStyleGrid: React.FC<{
  value: BrushStyle;
  onChange: (style: BrushStyle) => void;
  tr: (ko: string, en: string) => string;
}> = ({ value, onChange, tr }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
    <span className="field-label">{tr('붓 형태', 'Brush Style')}</span>
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
        gap: 5,
      }}
    >
      {BRUSH_STYLES.map((item) => {
        const active = value === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            title={tr(item.labelKo, item.labelEn)}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 2,
              padding: '5px 3px 4px',
              borderRadius: 6,
              border: active ? '1px solid var(--accent)' : '1px solid var(--border)',
              background: active ? 'var(--accent-soft, rgba(59,130,246,0.16))' : 'var(--bg-input)',
              color: active ? 'var(--accent-text)' : 'var(--text-secondary)',
              cursor: 'pointer',
              transition: 'all 0.12s ease',
            }}
          >
            <BrushPreviewCanvas style={item.id} active={active} />
            <span style={{ fontSize: 10.5, fontWeight: active ? 600 : 500, lineHeight: 1.15, whiteSpace: 'nowrap' }}>
              {tr(item.labelKo, item.labelEn)}
            </span>
          </button>
        );
      })}
    </div>
  </div>
);

export const RightInspector: React.FC<RightInspectorProps> = ({
  tab,
  onChangeTab,
  doc,
  activeTool,
  brushColor,
  brushSize,
  brushSoftness,
  brushStyle,
  onChangeBrush,
  arrowDefaults,
  onChangeArrowDefaults,
  textDefaults,
  textDefaultPresetId,
  onChangeTextDefaults,
  pendingStampId = null,
  onSelectPendingStamp,
  selectedIds,
  favoriteColors,
  userTextPresets,
  onAddFavoriteColor,
  onRemoveFavoriteColor,
  onUpdateBackground,
  onImportBackgroundImage,
  onOpenSampleBg,
  onSetAsBackground,
  onRemoveFromBackground,
  onDeleteBackground,
  onGroupSelected,
  onUngroupSelected,
  onSetClippingMask,
  onReleaseClippingMask,
  onSelectLayers,
  onUpdateLayer,
  onDuplicateLayer,
  onDeleteLayer,
  onMoveLayerOrder,
  onReorderLayers,
  onAlignLayers,
  onAddLayer,
  embeddedFonts,
  onPreviewFont,
  onCommitFont,
  onCancelFontPreview,
  onDownloadGoogleFont,
  onDeleteGoogleFont,
  onOpenBgRemove,
  onOpenShapeImage,
  onOpenVectorEdit,
  onDecomposeSvg,
  onInsertTypographyPreset,
  activeTypoPreviewId = null,
  onInsertArrowStamp,
  onSaveTextPreset,
  onDeleteTextPreset,
  marqueeRadius = 0,
  onChangeMarqueeRadius,
  hasMarquee = false,
  marqueeKind = null,
  onCopyMarquee,
  onDeleteMarquee,
  onDuplicateMarqueeToLayer,
  onClearMarquee,
  radialCenterEdit = null,
  onToggleRadialCenter,
  rainbowStopsEdit = null,
  onToggleRainbowStops,
  onActivateRainbowStops,
}) => {
  const { lang, tr } = useI18n();
  const textPasteRef = useRef(false);
  const [newPresetName, setNewPresetName] = useState('');
  const [textSubTab, setTextSubTab] = useState<'font' | 'typography' | 'style'>('font');
  const [, setTypoFontTick] = useState(0);

  useEffect(() => {
    if (tab !== 'text') return;
    let active = true;
    const families = getAllTypographyPresetFontFamilies();
    Promise.all(families.map((f) => ensureFontLoaded(f))).then((results) => {
      if (active && results.some(Boolean)) {
        setTypoFontTick((t) => t + 1);
      }
    });
    return () => {
      active = false;
    };
  }, [tab]);
  const layer = doc.layers.find((l) => l.id === selectedIds[0]) ?? null;
  const allPresets = [...BUILTIN_TEXT_PRESETS, ...userTextPresets];

  useEffect(() => {
    if (selectedIds.length > 0 && layer?.type === 'text') {
      setTextSubTab((prev) => (prev === 'typography' ? 'font' : prev));
    }
  }, [selectedIds, layer?.id, layer?.type]);

  const fitCoverImage = (l: CanvasLayer & { type: 'image' }, mode: 'cover' | 'contain') => {
    const docW = doc.width || CANVAS_WIDTH;
    const docH = doc.height || CANVAS_HEIGHT;
    const crop = l.props.crop ?? { x: 0, y: 0, w: 1, h: 1 };
    const effW = Math.max(1, l.props.naturalWidth * (crop.w || 1));
    const effH = Math.max(1, l.props.naturalHeight * (crop.h || 1));
    const imgRatio = effW / effH;
    const canvasRatio = docW / docH;
    let w = docW;
    let h = docH;
    if (mode === 'cover') {
      if (imgRatio > canvasRatio) w = docH * imgRatio;
      else h = docW / imgRatio;
    } else {
      if (imgRatio > canvasRatio) h = docW / imgRatio;
      else w = docH * imgRatio;
    }
    onUpdateLayer(l.id, { x: (docW - w) / 2, y: (docH - h) / 2, width: w, height: h }, true);
  };

  return (
    <aside className="right-inspector">
      <div className="inspector-tabs">
        <button type="button" className={`inspector-tab ${tab === 'props' ? 'active' : ''}`} onClick={() => onChangeTab('props')}>
          <SlidersHorizontal size={12} /> {tr('속성', 'Props')}
        </button>
        <button type="button" className={`inspector-tab ${tab === 'bg' ? 'active' : ''}`} onClick={() => onChangeTab('bg')}>
          <ImageIcon size={12} /> {tr('배경', 'BG')}
        </button>
        <button type="button" className={`inspector-tab ${tab === 'adjust' ? 'active' : ''}`} onClick={() => onChangeTab('adjust')}>
          <Sparkles size={12} /> {tr('보정', 'Adjust')}
        </button>
        <button type="button" className={`inspector-tab ${tab === 'text' ? 'active' : ''}`} onClick={() => onChangeTab('text')}>
          <Type size={12} /> {tr('글자', 'Text')}
        </button>
        <button type="button" className={`inspector-tab ${tab === 'layers' ? 'active' : ''}`} onClick={() => onChangeTab('layers')}>
          <Layers size={12} /> {tr('레이어', 'Layers')}
        </button>
      </div>

      <div className={`inspector-body ${tab === 'text' && textSubTab === 'typography' ? 'inspector-body-fill' : ''}`}>
        {/* === PROPS TAB === */}
        {tab === 'props' && (
          <>
            {activeTool === 'brush' && (
              <div className="panel-card">
                <div className="panel-card-title">{tr('붓 도구 설정', 'Brush Settings')}</div>
                <BrushStyleGrid value={brushStyle} onChange={(s) => onChangeBrush({ style: s })} tr={tr} />
                <div className="field-row">
                  <span className="field-label">{tr('색상', 'Color')}</span>
                  <ColorPickerButton
                    color={brushColor}
                    onChange={(c) => onChangeBrush({ color: c })}
                    favorites={favoriteColors}
                    onAddFavorite={onAddFavoriteColor}
                    onRemoveFavorite={onRemoveFavoriteColor}
                  />
                </div>
                <div className="slider-row">
                  <div className="slider-header">
                    <span>{tr('굵기', 'Size')}</span>
                    <EditableNumberInput
                      value={brushSize}
                      min={1}
                      style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                      onCommit={(val) => onChangeBrush({ size: val })}
                    />
                  </div>
                  <input type="range" min={1} max={120} value={Math.min(120, brushSize)} onChange={(e) => onChangeBrush({ size: Number(e.target.value) })} />
                </div>
                {activeTool === 'brush' && (
                  <div className="slider-row">
                    <div className="slider-header">
                      <span>{tr('부드러움', 'Softness')}</span>
                      <EditableNumberInput
                        value={Math.round(brushSoftness * 100)}
                        min={0}
                        max={100}
                        style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                        onCommit={(val) => onChangeBrush({ softness: val / 100 })}
                      />
                    </div>
                    <input type="range" min={0} max={100} value={Math.round(brushSoftness * 100)} onChange={(e) => onChangeBrush({ softness: Number(e.target.value) / 100 })} />
                  </div>
                )}
              </div>
            )}

            {/* Arrow Tool Default Properties (shown at once before drawing) */}
            {!layer && (activeTool === 'arrow' || activeTool === 'curvedArrow') && (
              <div className="panel-card">
                <div className="panel-card-title">
                  {activeTool === 'curvedArrow'
                    ? tr('곡선 화살표 기본 설정', 'Curved Arrow Defaults')
                    : tr('화살표 기본 설정', 'Arrow Defaults')}
                </div>
                <div className="field-row">
                  <span className="field-label">{tr('선 색상', 'Stroke Color')}</span>
                  <ColorPickerButton
                    color={arrowDefaults.strokeColor}
                    onChange={(c) => onChangeArrowDefaults({ strokeColor: c })}
                    favorites={favoriteColors}
                    onAddFavorite={onAddFavoriteColor}
                    onRemoveFavorite={onRemoveFavoriteColor}
                  />
                </div>
                <div className="slider-row">
                  <div className="slider-header">
                    <span>{tr('선 두께', 'Stroke Width')}</span>
                    <EditableNumberInput
                      value={arrowDefaults.strokeWidth}
                      min={1}
                      style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                      onCommit={(val) => onChangeArrowDefaults({ strokeWidth: val })}
                    />
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={40}
                    value={Math.min(40, arrowDefaults.strokeWidth)}
                    onChange={(e) => onChangeArrowDefaults({ strokeWidth: Number(e.target.value) })}
                  />
                </div>
                <label className="field-row" style={{ cursor: 'pointer' }}>
                  <span>{tr('점선', 'Dashed')}</span>
                  <input
                    type="checkbox"
                    checked={arrowDefaults.dashed}
                    onChange={(e) => onChangeArrowDefaults({ dashed: e.target.checked })}
                  />
                </label>
                <div className="field-row">
                  <span className="field-label">{tr('시작 모양', 'Start Cap')}</span>
                  <select
                    className="select"
                    style={{ width: 140 }}
                    value={arrowDefaults.arrowStart}
                    onChange={(e) => onChangeArrowDefaults({ arrowStart: e.target.value as ArrowStartStyle })}
                  >
                    <option value="butt">{tr('직각', 'Flat')}</option>
                    <option value="round">{tr('라운드', 'Round')}</option>
                    <option value="dot">{tr('둥근 점', 'Dot')}</option>
                    <option value="triangle">{tr('삼각 화살촉', 'Triangle')}</option>
                    <option value="open">{tr('열린 화살촉', 'Open')}</option>
                    <option value="diamond">{tr('다이아몬드', 'Diamond')}</option>
                  </select>
                </div>
                <div className="field-row">
                  <span className="field-label">{tr('끝 화살촉', 'End Head')}</span>
                  <select
                    className="select"
                    style={{ width: 140 }}
                    value={arrowDefaults.arrowEnd}
                    onChange={(e) => onChangeArrowDefaults({ arrowEnd: e.target.value as ArrowEndStyle })}
                  >
                    <option value="triangle">{tr('삼각 화살촉', 'Triangle')}</option>
                    <option value="open">{tr('열린 화살촉', 'Open')}</option>
                    <option value="openHalfTop">{tr('한쪽 열린 (위)', 'Open Half (Top)')}</option>
                    <option value="openHalfBottom">{tr('한쪽 열린 (아래)', 'Open Half (Bottom)')}</option>
                    <option value="diamond">{tr('다이아몬드', 'Diamond')}</option>
                    <option value="dot">{tr('둥근 점', 'Dot')}</option>
                    <option value="none">{tr('없음', 'None')}</option>
                  </select>
                </div>
              </div>
            )}

            {(activeTool === 'marqueeRect' || activeTool === 'marqueeEllipse' || hasMarquee) && (
              <div className="panel-card">
                <div className="panel-card-title">
                  <span>{tr('마크 도구', 'Marquee Tool')}</span>
                  <span style={{ fontWeight: 500, fontSize: 12.5 }}>
                    {activeTool === 'marqueeRect' || marqueeKind === 'rect'
                      ? tr('사각형', 'Rect')
                      : activeTool === 'marqueeEllipse' || marqueeKind === 'ellipse'
                        ? tr('원형', 'Ellipse')
                        : tr('다각형', 'Polygon')}
                  </span>
                </div>
                {(activeTool === 'marqueeRect' || marqueeKind === 'rect') && (
                  <div className="prop-row">
                    <span className="prop-label">{tr('모서리 라운드', 'Corner Radius')}</span>
                    <input
                      type="range"
                      min={0}
                      max={300}
                      value={marqueeRadius}
                      onChange={(e) => onChangeMarqueeRadius?.(Number(e.target.value))}
                    />
                    <EditableNumberInput
                      value={marqueeRadius}
                      min={0}
                      max={300}
                      onCommit={(v) => onChangeMarqueeRadius?.(Math.max(0, Math.min(300, Math.round(v))))}
                    />
                  </div>
                )}
                {hasMarquee ? (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 6 }}>
                    <button type="button" className="btn btn-sm" onClick={() => onCopyMarquee?.()}>
                      {tr('복사 (⌘C)', 'Copy (⌘C)')}
                    </button>
                    <button type="button" className="btn btn-sm" style={{ color: '#f87171' }} onClick={() => onDeleteMarquee?.()}>
                      {tr('삭제 (Del)', 'Delete')}
                    </button>
                    <button type="button" className="btn btn-primary btn-sm" style={{ gridColumn: '1 / -1' }} onClick={() => onDuplicateMarqueeToLayer?.()}>
                      {tr('새 레이어로 복제 (⌘J)', 'Duplicate to Layer (⌘J)')}
                    </button>
                    <button type="button" className="btn btn-sm" style={{ gridColumn: '1 / -1' }} onClick={() => onClearMarquee?.()}>
                      {tr('마킹 해제 (Esc)', 'Clear Selection')}
                    </button>
                  </div>
                ) : (
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.5, marginTop: 4 }}>
                    {activeTool === 'marqueeRect'
                      ? tr('드래그해 사각형 마킹 영역을 지정하세요. (Shift: 정사각형)', 'Drag to create a rectangular marquee. (Shift: Square)')
                      : tr('드래그해 원형 마킹 영역을 지정하세요. (Shift: 정원)', 'Drag to create an elliptical marquee. (Shift: Circle)')}
                  </div>
                )}
              </div>
            )}

            {!layer &&
              activeTool !== 'brush' &&
              activeTool !== 'arrow' &&
              activeTool !== 'curvedArrow' &&
              activeTool !== 'marqueeRect' &&
              activeTool !== 'marqueeEllipse' && (
                <div className="panel-card" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 18, fontSize: 13, lineHeight: 1.55 }}>
                  {activeTool === 'rectangle'
                    ? tr('캔버스를 드래그해 사각형을 그리거나 클릭해 크기·속성을 입력해 생성하세요. (Shift: 정사각형)', 'Drag to draw a rectangle, or click to enter size & properties. (Shift: Square)')
                    : activeTool === 'ellipse'
                      ? tr('캔버스를 드래그해 원을 그리거나 클릭해 크기·속성을 입력해 생성하세요. (Shift: 정원)', 'Drag to draw a circle, or click to enter size & properties. (Shift: Circle)')
                      : activeTool === 'line'
                        ? tr('캔버스를 드래그해 선을 그리세요. (Shift: 수평/수직/45°)', 'Drag to draw a line. (Shift: Horizontal/Vertical/45°)')
                        : activeTool === 'lasso'
                          ? tr('드래그해 자유 올가미 영역을 그리세요. 이미지 선택 시 해당 영역만 오려냅니다.', 'Drag a freehand lasso path. Cuts out the selected image inside the path.')
                          : activeTool === 'polygonalLasso'
                            ? tr('점을 찍고 시작점/더블클릭으로 닫은 뒤 꺾인 앵커를 드래그해 조절하고 적용하세요.', 'Click points to close the polygon, drag anchors to refine, then click Apply.')
                            : activeTool === 'pen'
                              ? tr('클릭: 직선 앵커 / 드래그: 곡선 핸들 (시작점 클릭으로 닫기)', 'Click: corner anchor / Drag: curve handles (Click start to close)')
                              : activeTool === 'penAddAnchor'
                                ? tr('경로 선 위를 클릭해 새 앵커 포인트를 추가하세요.', 'Click on a path segment to add an anchor point.')
                                : activeTool === 'penDeleteAnchor'
                                  ? tr('앵커 포인트를 클릭해 삭제하세요.', 'Click an anchor point to delete it.')
                                  : activeTool === 'penConvertPoint'
                                    ? tr('앵커 클릭: 각으로 변환 / 드래그: 곡선 핸들 조절', 'Click anchor: corner / Drag anchor: pull smooth handles')
                                    : activeTool === 'polyline'
                          ? tr('점을 차례로 클릭하고 더블클릭(또는 Enter)으로 꺾은선을 완료하세요.', 'Click points and double-click (or Enter) to finish the polyline.')
                          : tr('캔버스에서 개체를 선택하면 속성을 편집할 수 있습니다.', 'Select an object on the canvas to edit its properties.')}
                </div>
              )}
            {/* Multi-Selection / Group / Clipping Mask Card */}
            {selectedIds.length >= 1 && (() => {
              const selLayers = doc.layers.filter((l) => selectedIds.includes(l.id));
              const hasGroup = selLayers.some((l) => Boolean(l.groupId));
              const hasMask = selLayers.some((l) => Boolean(l.clipMaskId) || Boolean(l.isClipMaskBase));
              const showCard = selectedIds.length >= 2 || hasGroup || hasMask;
              if (!showCard) return null;
              const canGroup = selectedIds.length >= 2 && Boolean(onGroupSelected);
              const canUngroup = hasGroup && Boolean(onUngroupSelected);
              const canSetMask = selectedIds.length >= 2 && Boolean(onSetClippingMask);
              const canReleaseMask = hasMask && Boolean(onReleaseClippingMask);
              return (
                <div className="panel-card">
                  <div className="panel-card-title">
                    <span>{tr('그룹 · 클리핑 마스크', 'Group · Clipping Mask')}</span>
                    <span style={{ fontWeight: 500, color: 'var(--text-muted)' }}>
                      {tr(`${selLayers.length}개 선택`, `${selLayers.length} selected`)}
                    </span>
                  </div>
                  <div className="grid-2" style={{ gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={!canGroup}
                      onClick={() => onGroupSelected?.()}
                    >
                      <Group size={12} /> {tr('그룹', 'Group')}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={!canUngroup}
                      onClick={() => onUngroupSelected?.()}
                    >
                      <Ungroup size={12} /> {tr('언그룹', 'Ungroup')}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={!canSetMask}
                      onClick={() => onSetClippingMask?.()}
                    >
                      <Layers size={12} /> {tr('클리핑 마스크 설정', 'Set Clip Mask')}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={!canReleaseMask}
                      onClick={() => onReleaseClippingMask?.()}
                    >
                      <Layers size={12} /> {tr('클리핑 마스크 해제', 'Release Mask')}
                    </button>
                  </div>
                </div>
              );
            })()}
            {/* Transform Card */}
            {layer && (
              <div className="panel-card">
                <div className="panel-card-title">
                  <span>{tr('위치 · 크기 · 회전', 'Transform')}</span>
                  <span style={{ fontWeight: 500 }}>{layer.name}</span>
                </div>
                <div className="grid-2">
                  <label className="field-row">
                    <span className="field-label">X</span>
                    <EditableNumberInput value={layer.x} onCommit={(val) => onUpdateLayer(layer.id, { x: val }, true)} />
                  </label>
                  <label className="field-row">
                    <span className="field-label">Y</span>
                    <EditableNumberInput value={layer.y} onCommit={(val) => onUpdateLayer(layer.id, { y: val }, true)} />
                  </label>
                  <label className="field-row">
                    <span className="field-label">W</span>
                    <EditableNumberInput value={layer.width} min={10} onCommit={(val) => onUpdateLayer(layer.id, { width: val }, true)} />
                  </label>
                  <label className="field-row">
                    <span className="field-label">H</span>
                    <EditableNumberInput value={layer.height} min={10} onCommit={(val) => onUpdateLayer(layer.id, { height: val }, true)} />
                  </label>
                </div>
                {(layer.type === 'clipart' || layer.type === 'image') && (() => {
                  const isImg = layer.type === 'image';
                  const maxInput = isImg ? 4096 : 1440;
                  const maxSlider = isImg ? 2560 : 1200;
                  const curSize = Math.round(Math.max(layer.width, layer.height));
                  const ratio = layer.width / Math.max(1, layer.height);
                  const applySize = (nextSize: number, commit: boolean) => {
                    const s = Math.max(24, Math.min(maxInput, nextSize));
                    const nextW = ratio >= 1 ? s : s * ratio;
                    const nextH = ratio >= 1 ? s / ratio : s;
                    const cx = layer.x + layer.width / 2;
                    const cy = layer.y + layer.height / 2;
                    onUpdateLayer(
                      layer.id,
                      {
                        x: Math.round(cx - nextW / 2),
                        y: Math.round(cy - nextH / 2),
                        width: Math.round(nextW),
                        height: Math.round(nextH),
                      },
                      commit
                    );
                  };
                  return (
                    <div className="slider-row">
                      <div className="slider-header">
                        <span>{tr('크기', 'Size')}</span>
                        <EditableNumberInput
                          value={curSize}
                          min={24}
                          max={maxInput}
                          style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                          onCommit={(val) => applySize(val, true)}
                        />
                      </div>
                      <input
                        type="range"
                        min={24}
                        max={maxSlider}
                        value={Math.min(maxSlider, Math.max(24, curSize))}
                        onChange={(e) => applySize(Number(e.target.value), false)}
                      />
                    </div>
                  );
                })()}
                <div className="slider-row">
                  <div className="slider-header">
                    <span>{tr('회전', 'Rotation')}</span>
                    <EditableNumberInput
                      value={Math.round(layer.rotation)}
                      min={-180}
                      max={180}
                      style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                      onCommit={(val) => onUpdateLayer(layer.id, { rotation: val }, true)}
                    />
                  </div>
                  <input type="range" min={-180} max={180} value={layer.rotation} onChange={(e) => onUpdateLayer(layer.id, { rotation: Number(e.target.value) })} />
                </div>
                {(() => {
                  const layerIdx = doc.layers.findIndex((l) => l.id === layer.id);
                  const isTop = layerIdx >= doc.layers.length - 1;
                  const isBottom = layerIdx <= 0;
                  return (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <span className="field-label">{tr('순서 정렬', 'Layer Order')}</span>
                      <div className="grid-4" style={{ gap: 4 }}>
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{ padding: '0 4px', fontSize: 11.5 }}
                          disabled={isTop}
                          title={tr('맨 위로', 'Bring to Front')}
                          onClick={() => onMoveLayerOrder(layer.id, 'top')}
                        >
                          <ArrowUpToLine size={12} /> {tr('맨 위', 'Front')}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{ padding: '0 4px', fontSize: 11.5 }}
                          disabled={isTop}
                          title={tr('위로', 'Bring Forward')}
                          onClick={() => onMoveLayerOrder(layer.id, 'up')}
                        >
                          <ArrowUp size={12} /> {tr('위로', 'Up')}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{ padding: '0 4px', fontSize: 11.5 }}
                          disabled={isBottom}
                          title={tr('아래로', 'Send Backward')}
                          onClick={() => onMoveLayerOrder(layer.id, 'down')}
                        >
                          <ArrowDown size={12} /> {tr('아래로', 'Down')}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{ padding: '0 4px', fontSize: 11.5 }}
                          disabled={isBottom}
                          title={tr('맨 아래로', 'Send to Back')}
                          onClick={() => onMoveLayerOrder(layer.id, 'bottom')}
                        >
                          <ArrowDownToLine size={12} /> {tr('맨 아래', 'Back')}
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* Vector Edit Card (for SVG image & clipart layers) */}
            {(layer?.type === 'image' || layer?.type === 'clipart') && isSvgDataUrl(layer.props.src) && (() => {
              const palette = extractSvgPalette(layer.props.src);
              return (
                <div className="panel-card">
                  <div className="panel-card-title">
                    <span>{tr('벡터 편집 (SVG)', 'Vector Edit (SVG)')}</span>
                    <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {tr(`${palette.length}색`, `${palette.length} color${palette.length === 1 ? '' : 's'}`)}
                    </span>
                  </div>
                  <div className="grid-2" style={{ gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onOpenVectorEdit?.(layer.id)}
                    >
                      <PenTool size={12} /> {tr('패스 · 노드 편집', 'Edit Paths')}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onDecomposeSvg?.(layer.id)}
                    >
                      <Ungroup size={12} /> {tr('요소별 분해', 'Split Layers')}
                    </button>
                  </div>
                  {palette.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
                      <div className="field-row" style={{ gap: 8 }}>
                        <span className="field-label" style={{ fontSize: 12 }}>{tr('일괄 단색', 'All One')}</span>
                        <ColorPickerButton
                          color={palette[0]?.color || '#ffffff'}
                          onChange={(c) => {
                            const nextSrc = recolorSvgAllColors(layer.props.src, c);
                            const patch =
                              layer.type === 'image'
                                ? { props: { ...layer.props, src: nextSrc } }
                                : { props: { ...layer.props, src: nextSrc } };
                            onUpdateLayer(layer.id, patch, true);
                          }}
                          favorites={favoriteColors}
                          onAddFavorite={onAddFavoriteColor}
                          onRemoveFavorite={onRemoveFavoriteColor}
                        />
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 168, overflowY: 'auto' }}>
                        {palette.map((entry, idx) => (
                          <div key={`svg-c-${idx}`} className="field-row" style={{ gap: 8 }}>
                            <ColorPickerButton
                              color={entry.color}
                              onChange={(c) => {
                                const nextSrc = recolorSvgDataUrl(layer.props.src, entry.color, c);
                                const patch =
                                  layer.type === 'image'
                                    ? { props: { ...layer.props, src: nextSrc } }
                                    : { props: { ...layer.props, src: nextSrc } };
                                onUpdateLayer(layer.id, patch, false);
                              }}
                              favorites={favoriteColors}
                              onAddFavorite={onAddFavoriteColor}
                              onRemoveFavorite={onRemoveFavoriteColor}
                            />
                            <span style={{ fontSize: 12, fontFamily: 'var(--font-mono)', flex: 1 }}>
                              {entry.color.toUpperCase()}
                            </span>
                            <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>×{entry.count}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
            {/* Image Layer Properties */}
            {layer?.type === 'image' && (
              <div className="panel-card">
                <div className="panel-card-title">{tr('이미지 편집', 'Image Options')}</div>
                <div className="grid-2">
                  <button
                    type="button"
                    className="btn btn-sm custom-tooltip"
                    data-tooltip={tr(
                      '빈 여백 없이 캔버스 전체를 꽉 채웁니다. 비율이 다르면 넘치는 부분이 잘릴 수 있습니다.',
                      'Fills the entire canvas with no empty space. Edges may be cropped if aspect ratios differ.'
                    )}
                    onClick={() => fitCoverImage(layer, 'cover')}
                  >
                    <Maximize size={12} /> {tr('캔버스 채우기', 'Fill Canvas')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm custom-tooltip custom-tooltip-right"
                    data-tooltip={tr(
                      '이미지 전체가 잘리지 않고 캔버스 안에 다 보이도록 맞춥니다. 비율이 다르면 여백이 생길 수 있습니다.',
                      'Fits the entire image inside the canvas without cropping. Empty margins may appear if aspect ratios differ.'
                    )}
                    onClick={() => fitCoverImage(layer, 'contain')}
                  >
                    {tr('캔버스 맞추기', 'Fit Canvas')}
                  </button>
                  <button type="button" className={`btn btn-sm ${layer.props.flipX ? 'btn-active' : ''}`} onClick={() => onUpdateLayer(layer.id, { props: { ...layer.props, flipX: !layer.props.flipX } }, true)}>
                    <FlipHorizontal size={12} /> {tr('좌우 반전', 'Flip H')}
                  </button>
                  <button type="button" className={`btn btn-sm ${layer.props.flipY ? 'btn-active' : ''}`} onClick={() => onUpdateLayer(layer.id, { props: { ...layer.props, flipY: !layer.props.flipY } }, true)}>
                    <FlipVertical size={12} /> {tr('상하 반전', 'Flip V')}
                  </button>
                </div>
                <div className={doc.background.image?.src ? 'grid-2' : undefined}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ width: '100%' }}
                    onClick={() => onSetAsBackground(layer.id)}
                  >
                    <ImagePlus size={12} /> {tr('배경으로 넣기', 'Set as BG')}
                  </button>
                  {doc.background.image?.src && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ width: '100%' }}
                      onClick={onRemoveFromBackground}
                    >
                      <ImageMinus size={12} /> {tr('배경에서 빼기', 'Detach BG')}
                    </button>
                  )}
                </div>
                <button type="button" className="btn btn-primary" onClick={onOpenBgRemove}>
                  <Scissors size={13} /> {tr('이미지 배경 제거', 'Remove Background')}
                </button>
                <div className="slider-row">
                  <div className="slider-header">
                    <span>{tr('투명도', 'Opacity')}</span>
                    <EditableNumberInput
                      value={Math.round(layer.opacity * 100)}
                      min={0}
                      max={100}
                      style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                      onCommit={(val) => onUpdateLayer(layer.id, { opacity: Math.max(0, Math.min(1, val / 100)) }, true)}
                    />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(layer.opacity * 100)}
                    onChange={(e) => onUpdateLayer(layer.id, { opacity: Number(e.target.value) / 100 }, false)}
                  />
                </div>
                <div className="slider-row">
                  <div className="slider-header">
                    <span>{tr('모서리 라운드', 'Corner Radius')}</span>
                    <EditableNumberInput
                      value={layer.props.border.radius}
                      min={0}
                      max={200}
                      style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                      onCommit={(val) =>
                        onUpdateLayer(layer.id, { props: { ...layer.props, border: { ...layer.props.border, radius: val } } }, true)
                      }
                    />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={200}
                    value={layer.props.border.radius}
                    onChange={(e) =>
                      onUpdateLayer(layer.id, { props: { ...layer.props, border: { ...layer.props.border, radius: Number(e.target.value) } } })
                    }
                  />
                </div>
                <label className="field-row" style={{ cursor: 'pointer' }}>
                  <span>{tr('테두리 적용', 'Border')}</span>
                  <input
                    type="checkbox"
                    checked={layer.props.border.enabled}
                    onChange={(e) =>
                      onUpdateLayer(layer.id, { props: { ...layer.props, border: { ...layer.props.border, enabled: e.target.checked } } }, true)
                    }
                  />
                </label>
                {layer.props.border.enabled && (
                  <>
                    <div className="field-row">
                      <span className="field-label">{tr('테두리 색상', 'Border Color')}</span>
                      <ColorPickerButton
                        color={layer.props.border.color}
                        onChange={(c) => onUpdateLayer(layer.id, { props: { ...layer.props, border: { ...layer.props.border, color: c } } })}
                        favorites={favoriteColors}
                        onAddFavorite={onAddFavoriteColor}
                        onRemoveFavorite={onRemoveFavoriteColor}
                      />
                    </div>
                    <div className="slider-row">
                      <div className="slider-header">
                        <span>{tr('두께', 'Width')}</span>
                        <EditableNumberInput
                          value={layer.props.border.width}
                          min={1}
                          max={40}
                          style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                          onCommit={(val) =>
                            onUpdateLayer(layer.id, { props: { ...layer.props, border: { ...layer.props.border, width: val } } }, true)
                          }
                        />
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={40}
                        value={layer.props.border.width}
                        onChange={(e) =>
                          onUpdateLayer(layer.id, { props: { ...layer.props, border: { ...layer.props.border, width: Number(e.target.value) } } })
                        }
                      />
                    </div>
                  </>
                )}
                <ShadowEditor
                  title={tr('그림자 적용', 'Shadow')}
                  shadow={layer.props.shadow}
                  onChange={(next, commit) =>
                    onUpdateLayer(layer.id, { props: { ...layer.props, shadow: next } }, commit)
                  }
                  favorites={favoriteColors}
                  onAddFavorite={onAddFavoriteColor}
                  onRemoveFavorite={onRemoveFavoriteColor}
                />
              </div>
            )}

            {/* Shape Layer Properties */}
            {layer?.type === 'shape' && (
              <div className="panel-card">
                <div className="panel-card-title">{tr('도형 스타일', 'Shape Style')} ({layer.props.kind})</div>
                {layer.props.kind === 'brush' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingBottom: 6, marginBottom: 4, borderBottom: '1px solid var(--border)' }}>
                    <BrushStyleGrid
                      value={layer.props.brushStyle ?? 'round'}
                      onChange={(s) => onUpdateLayer(layer.id, { props: { ...layer.props, brushStyle: s } }, true)}
                      tr={tr}
                    />
                    <div className="slider-row">
                      <div className="slider-header">
                        <span>{tr('부드러움', 'Softness')}</span>
                        <EditableNumberInput
                          value={Math.round((layer.props.brushSoftness ?? 0.35) * 100)}
                          min={0}
                          max={100}
                          style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                          onCommit={(val) => onUpdateLayer(layer.id, { props: { ...layer.props, brushSoftness: val / 100 } }, true)}
                        />
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={Math.round((layer.props.brushSoftness ?? 0.35) * 100)}
                        onChange={(e) => onUpdateLayer(layer.id, { props: { ...layer.props, brushSoftness: Number(e.target.value) / 100 } })}
                      />
                    </div>
                  </div>
                )}
                {(layer.props.kind === 'rectangle' || layer.props.kind === 'ellipse' || layer.props.kind === 'triangle' || layer.props.kind === 'star') && (
                  <>
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                        paddingBottom: 6,
                        marginBottom: 4,
                        borderBottom: '1px solid var(--border)',
                      }}
                    >
                      <div className="panel-card-title">{tr('사진 마스크', 'Photo Mask')}</div>
                      {layer.props.imageFill?.src ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <div
                            style={{
                              width: 42,
                              height: 32,
                              borderRadius: layer.props.kind === 'ellipse' ? '50%' : 5,
                              overflow: 'hidden',
                              border: '1px solid var(--border-strong)',
                              flexShrink: 0,
                              background: 'var(--bg-input)',
                            }}
                          >
                            <img
                              src={layer.props.imageFill.src}
                              alt=""
                              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                            />
                          </div>
                          <button type="button" className="btn btn-sm btn-primary" style={{ flex: 1 }} onClick={onOpenShapeImage}>
                            <ImagePlus size={12} /> {tr('사진 편집 / 변경', 'Edit / Replace')}
                          </button>
                          <button
                            type="button"
                            className="btn btn-icon btn-sm"
                            style={{ color: 'var(--accent-text)' }}
                            title={tr('마스크 사진 제거', 'Remove mask photo')}
                            onClick={() => onUpdateLayer(layer.id, { props: { ...layer.props, imageFill: null } }, true)}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      ) : (
                        <button type="button" className="btn btn-primary" onClick={onOpenShapeImage}>
                          <ImagePlus size={13} /> {tr('사진 넣기', 'Insert Photo')}
                        </button>
                      )}
                    </div>
                    <label className="field-row" style={{ cursor: 'pointer' }}>
                      <span>{tr('면 채우기', 'Fill')}</span>
                      <input
                        type="checkbox"
                        checked={layer.props.fillEnabled}
                        onChange={(e) =>
                          onUpdateLayer(layer.id, { props: { ...layer.props, fillEnabled: e.target.checked } }, true)
                        }
                      />
                    </label>
                    {layer.props.fillEnabled && (
                      <>
                        {!layer.props.fillGradient?.enabled && (
                          <div className="field-row">
                            <span className="field-label">{tr('면 색상', 'Fill Color')}</span>
                            <ColorPickerButton
                              color={layer.props.fillColor}
                              onChange={(c) => onUpdateLayer(layer.id, { props: { ...layer.props, fillColor: c } })}
                              favorites={favoriteColors}
                              onAddFavorite={onAddFavoriteColor}
                              onRemoveFavorite={onRemoveFavoriteColor}
                            />
                          </div>
                        )}
                        <GradientEditor
                          label={tr('면 그라데이션', 'Fill Gradient')}
                          gradient={layer.props.fillGradient}
                          baseColor={layer.props.fillColor}
                          baseOpacity={layer.props.fillOpacity ?? 1}
                          onChange={(g, commit) =>
                            onUpdateLayer(layer.id, { props: { ...layer.props, fillGradient: g } }, commit)
                          }
                          radialCenterActive={radialCenterEdit?.layerId === layer.id && radialCenterEdit.target === 'fill'}
                          onToggleRadialCenter={() => onToggleRadialCenter?.(layer.id, 'fill')}
                          rainbowStopsActive={rainbowStopsEdit?.layerId === layer.id && rainbowStopsEdit.target === 'fill'}
                          onToggleRainbowStops={() => onToggleRainbowStops?.(layer.id, 'fill')}
                          onActivateRainbowStops={() => onActivateRainbowStops?.(layer.id, 'fill')}
                          favorites={favoriteColors}
                          onAddFavorite={onAddFavoriteColor}
                          onRemoveFavorite={onRemoveFavoriteColor}
                        />
                        <div className="slider-row">
                          <div className="slider-header">
                            <span>{tr('면 투명도', 'Fill Opacity')}</span>
                            <EditableNumberInput
                              value={Math.round((layer.props.fillOpacity ?? 1) * 100)}
                              min={0}
                              max={100}
                              style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                              onCommit={(val) =>
                                onUpdateLayer(layer.id, { props: { ...layer.props, fillOpacity: Math.max(0, Math.min(1, val / 100)) } }, true)
                              }
                            />
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={Math.round((layer.props.fillOpacity ?? 1) * 100)}
                            onChange={(e) =>
                              onUpdateLayer(layer.id, { props: { ...layer.props, fillOpacity: Number(e.target.value) / 100 } }, false)
                            }
                          />
                        </div>
                      </>
                    )}
                    {layer.props.kind === 'rectangle' && (
                      <div className="slider-row">
                        <div className="slider-header">
                          <span>{tr('모서리 둥글기', 'Corner Radius')}</span>
                          <EditableNumberInput
                            value={layer.props.cornerRadius}
                            min={0}
                            max={200}
                            style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                            onCommit={(val) =>
                              onUpdateLayer(layer.id, { props: { ...layer.props, cornerRadius: val } }, true)
                            }
                          />
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={200}
                          value={layer.props.cornerRadius}
                          onChange={(e) =>
                            onUpdateLayer(layer.id, { props: { ...layer.props, cornerRadius: Number(e.target.value) } })
                          }
                        />
                      </div>
                    )}
                    {layer.props.kind === 'ellipse' && (() => {
                      const arcStart = layer.props.arcStartAngle ?? 0;
                      const arcSweep = layer.props.arcSweepAngle ?? 360;
                      const arcInner = layer.props.arcInnerRatio ?? 0;
                      const arcRadius = layer.props.cornerRadius ?? 0;
                      const arcCx = layer.props.centerOffsetX ?? 0;
                      const arcCy = layer.props.centerOffsetY ?? 0;
                      const isModified =
                        arcStart !== 0 ||
                        arcSweep !== 360 ||
                        arcInner !== 0 ||
                        arcRadius !== 0 ||
                        arcCx !== 0 ||
                        arcCy !== 0;
                      return (
                        <div
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 6,
                            paddingTop: 6,
                            marginTop: 4,
                            borderTop: '1px solid var(--border)',
                          }}
                        >
                          <div className="field-row">
                            <span className="panel-card-title" style={{ margin: 0 }}>{tr('아크 설정', 'Arc Settings')}</span>
                            {isModified && (
                              <button
                                type="button"
                                className="btn btn-sm"
                                style={{ height: 22, padding: '0 7px', fontSize: 11 }}
                                onClick={() =>
                                  onUpdateLayer(
                                    layer.id,
                                    {
                                      props: {
                                        ...layer.props,
                                        arcStartAngle: 0,
                                        arcSweepAngle: 360,
                                        arcInnerRatio: 0,
                                        cornerRadius: 0,
                                        centerOffsetX: 0,
                                        centerOffsetY: 0,
                                      },
                                    },
                                    true
                                  )
                                }
                              >
                                <RotateCcw size={11} /> {tr('초기화', 'Reset')}
                              </button>
                            )}
                          </div>
                          <div className="slider-row">
                            <div className="slider-header">
                              <span>{tr('시작 각도', 'Start Angle')}</span>
                              <EditableNumberInput
                                value={arcStart}
                                min={0}
                                max={360}
                                style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                                onCommit={(val) =>
                                  onUpdateLayer(layer.id, { props: { ...layer.props, arcStartAngle: Math.max(0, Math.min(360, val)) } }, true)
                                }
                              />
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={360}
                              value={arcStart}
                              onChange={(e) =>
                                onUpdateLayer(layer.id, { props: { ...layer.props, arcStartAngle: Number(e.target.value) } })
                              }
                            />
                          </div>
                          <div className="slider-row">
                            <div className="slider-header">
                              <span>{tr('각도 범위', 'Sweep Angle')}</span>
                              <EditableNumberInput
                                value={arcSweep}
                                min={1}
                                max={360}
                                style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                                onCommit={(val) =>
                                  onUpdateLayer(layer.id, { props: { ...layer.props, arcSweepAngle: Math.max(1, Math.min(360, val)) } }, true)
                                }
                              />
                            </div>
                            <input
                              type="range"
                              min={1}
                              max={360}
                              value={arcSweep}
                              onChange={(e) =>
                                onUpdateLayer(layer.id, { props: { ...layer.props, arcSweepAngle: Number(e.target.value) } })
                              }
                            />
                          </div>
                          <div className="slider-row">
                            <div className="slider-header">
                              <span>{tr('안쪽 비율 (도넛)', 'Inner Ratio')}</span>
                              <EditableNumberInput
                                value={Math.round(arcInner * 100)}
                                min={0}
                                max={95}
                                style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                                onCommit={(val) =>
                                  onUpdateLayer(layer.id, { props: { ...layer.props, arcInnerRatio: Math.max(0, Math.min(0.95, val / 100)) } }, true)
                                }
                              />
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={95}
                              value={Math.round(arcInner * 100)}
                              onChange={(e) =>
                                onUpdateLayer(layer.id, { props: { ...layer.props, arcInnerRatio: Number(e.target.value) / 100 } })
                              }
                            />
                          </div>
                          <div className="slider-row">
                            <div className="slider-header">
                              <span>{tr('꼭지점 라운드', 'Corner Radius')}</span>
                              <EditableNumberInput
                                value={arcRadius}
                                min={0}
                                max={200}
                                style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                                onCommit={(val) =>
                                  onUpdateLayer(layer.id, { props: { ...layer.props, cornerRadius: Math.max(0, Math.min(200, val)) } }, true)
                                }
                              />
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={200}
                              value={arcRadius}
                              onChange={(e) =>
                                onUpdateLayer(layer.id, { props: { ...layer.props, cornerRadius: Number(e.target.value) } })
                              }
                            />
                          </div>
                          <div className="slider-row">
                            <div className="slider-header">
                              <span>{tr('중심 X', 'Center X')}</span>
                              <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                                {Math.round(arcCx * 100)}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={-80}
                              max={80}
                              value={Math.round(arcCx * 100)}
                              onChange={(e) =>
                                onUpdateLayer(layer.id, { props: { ...layer.props, centerOffsetX: Number(e.target.value) / 100 } })
                              }
                            />
                          </div>
                          <div className="slider-row">
                            <div className="slider-header">
                              <span>{tr('중심 Y', 'Center Y')}</span>
                              <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                                {Math.round(arcCy * 100)}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={-80}
                              max={80}
                              value={Math.round(arcCy * 100)}
                              onChange={(e) =>
                                onUpdateLayer(layer.id, { props: { ...layer.props, centerOffsetY: Number(e.target.value) / 100 } })
                              }
                            />
                          </div>
                        </div>
                      );
                    })()}
                    {(layer.props.kind === 'triangle' || layer.props.kind === 'star') && (
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6,
                          paddingTop: 6,
                          marginTop: 4,
                          borderTop: '1px solid var(--border)',
                        }}
                      >
                        <div className="panel-card-title">
                          {layer.props.kind === 'star' ? tr('별 형태 설정', 'Star Settings') : tr('다각형 형태 설정', 'Polygon Settings')}
                        </div>
                        <div className="slider-row">
                          <div className="slider-header">
                            <span>{tr('꼭지점 수', 'Vertices')}</span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                              <button
                                type="button"
                                className="btn btn-sm"
                                style={{ width: 22, height: 22, padding: 0, fontSize: 13 }}
                                onClick={() => {
                                  const cur = layer.props.sides ?? (layer.props.kind === 'star' ? 5 : 3);
                                  onUpdateLayer(layer.id, { props: { ...layer.props, sides: Math.max(3, cur - 1) } }, true);
                                }}
                              >
                                −
                              </button>
                              <EditableNumberInput
                                value={layer.props.sides ?? (layer.props.kind === 'star' ? 5 : 3)}
                                min={3}
                                max={24}
                                style={{ width: 44, padding: '2px 4px', fontSize: 12.5, textAlign: 'center' }}
                                onCommit={(val) =>
                                  onUpdateLayer(layer.id, { props: { ...layer.props, sides: Math.max(3, Math.min(24, Math.round(val))) } }, true)
                                }
                              />
                              <button
                                type="button"
                                className="btn btn-sm"
                                style={{ width: 22, height: 22, padding: 0, fontSize: 13 }}
                                onClick={() => {
                                  const cur = layer.props.sides ?? (layer.props.kind === 'star' ? 5 : 3);
                                  onUpdateLayer(layer.id, { props: { ...layer.props, sides: Math.min(24, cur + 1) } }, true);
                                }}
                              >
                                +
                              </button>
                            </div>
                          </div>
                          <input
                            type="range"
                            min={3}
                            max={24}
                            value={layer.props.sides ?? (layer.props.kind === 'star' ? 5 : 3)}
                            onChange={(e) =>
                              onUpdateLayer(layer.id, { props: { ...layer.props, sides: Number(e.target.value) } })
                            }
                          />
                        </div>
                        {layer.props.kind === 'star' && (
                          <div className="slider-row">
                            <div className="slider-header">
                              <span>{tr('꼭지점 거리', 'Vertex Distance')}</span>
                              <EditableNumberInput
                                value={Math.round((layer.props.starOuterRatio ?? 1) * 100)}
                                min={10}
                                max={200}
                                style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                                onCommit={(val) =>
                                  onUpdateLayer(layer.id, { props: { ...layer.props, starOuterRatio: Math.max(0.1, Math.min(2.0, val / 100)) } }, true)
                                }
                              />
                            </div>
                            <input
                              type="range"
                              min={10}
                              max={200}
                              value={Math.round((layer.props.starOuterRatio ?? 1) * 100)}
                              onChange={(e) =>
                                onUpdateLayer(layer.id, { props: { ...layer.props, starOuterRatio: Number(e.target.value) / 100 } })
                              }
                            />
                          </div>
                        )}
                        {layer.props.kind === 'star' && (
                          <div className="slider-row">
                            <div className="slider-header">
                              <span>{tr('안쪽 비율', 'Inner Ratio')}</span>
                              <EditableNumberInput
                                value={Math.round((layer.props.starInnerRatio ?? 0.45) * 100)}
                                min={10}
                                max={95}
                                style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                                onCommit={(val) =>
                                  onUpdateLayer(layer.id, { props: { ...layer.props, starInnerRatio: val / 100 } }, true)
                                }
                              />
                            </div>
                            <input
                              type="range"
                              min={10}
                              max={95}
                              value={Math.round((layer.props.starInnerRatio ?? 0.45) * 100)}
                              onChange={(e) =>
                                onUpdateLayer(layer.id, { props: { ...layer.props, starInnerRatio: Number(e.target.value) / 100 } })
                              }
                            />
                          </div>
                        )}
                        <div className="slider-row">
                          <div className="slider-header">
                            <span>{tr('꼭지점 라운드', 'Outer Tip Round')}</span>
                            <EditableNumberInput
                              value={layer.props.cornerRadius}
                              min={0}
                              max={200}
                              style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                              onCommit={(val) =>
                                onUpdateLayer(layer.id, { props: { ...layer.props, cornerRadius: val } }, true)
                              }
                            />
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={200}
                            value={layer.props.cornerRadius}
                            onChange={(e) =>
                              onUpdateLayer(layer.id, { props: { ...layer.props, cornerRadius: Number(e.target.value) } })
                            }
                          />
                        </div>
                        {layer.props.kind === 'star' && (
                          <div className="slider-row">
                            <div className="slider-header">
                              <span>{tr('안쪽 연결점 라운드', 'Inner Valley Round')}</span>
                              <EditableNumberInput
                                value={layer.props.starInnerRadius ?? 0}
                                min={0}
                                max={200}
                                style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                                onCommit={(val) =>
                                  onUpdateLayer(layer.id, { props: { ...layer.props, starInnerRadius: val } }, true)
                                }
                              />
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={200}
                              value={layer.props.starInnerRadius ?? 0}
                              onChange={(e) =>
                                onUpdateLayer(layer.id, { props: { ...layer.props, starInnerRadius: Number(e.target.value) } })
                              }
                            />
                          </div>
                        )}
                        <div className="field-row" style={{ marginTop: 2 }}>
                          <span className="field-label">{tr('중심점 이동 (왜곡)', 'Center Shift')}</span>
                          {((layer.props.centerOffsetX ?? 0) !== 0 || (layer.props.centerOffsetY ?? 0) !== 0) && (
                            <button
                              type="button"
                              className="btn btn-sm"
                              style={{ height: 22, padding: '0 7px', fontSize: 11 }}
                              onClick={() =>
                                onUpdateLayer(layer.id, { props: { ...layer.props, centerOffsetX: 0, centerOffsetY: 0 } }, true)
                              }
                            >
                              <RotateCcw size={11} /> {tr('초기화', 'Reset')}
                            </button>
                          )}
                        </div>
                        <div className="slider-row">
                          <div className="slider-header">
                            <span>{tr('중심 X', 'Center X')}</span>
                            <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                              {Math.round((layer.props.centerOffsetX ?? 0) * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={-80}
                            max={80}
                            value={Math.round((layer.props.centerOffsetX ?? 0) * 100)}
                            onChange={(e) =>
                              onUpdateLayer(layer.id, { props: { ...layer.props, centerOffsetX: Number(e.target.value) / 100 } })
                            }
                          />
                        </div>
                        <div className="slider-row">
                          <div className="slider-header">
                            <span>{tr('중심 Y', 'Center Y')}</span>
                            <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                              {Math.round((layer.props.centerOffsetY ?? 0) * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={-80}
                            max={80}
                            value={Math.round((layer.props.centerOffsetY ?? 0) * 100)}
                            onChange={(e) =>
                              onUpdateLayer(layer.id, { props: { ...layer.props, centerOffsetY: Number(e.target.value) / 100 } })
                            }
                          />
                        </div>
                      </div>
                    )}
                  </>
                )}
                <label className="field-row" style={{ cursor: 'pointer', borderTop: '1px solid var(--border)', paddingTop: 6 }}>
                  <span>{tr('선', 'Stroke')}</span>
                  <input
                    type="checkbox"
                    checked={layer.props.strokeWidth > 0}
                    onChange={(e) =>
                      onUpdateLayer(
                        layer.id,
                        { props: { ...layer.props, strokeWidth: e.target.checked ? Math.max(1, layer.props.strokeWidth || 1) : 0 } },
                        true
                      )
                    }
                  />
                </label>
                {layer.props.strokeWidth > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    {!layer.props.strokeGradient?.enabled && (
                      <div className="field-row">
                        <span className="field-label">{tr('선 색상', 'Stroke Color')}</span>
                        <ColorPickerButton
                          color={layer.props.strokeColor}
                          onChange={(c) =>
                            onUpdateLayer(
                              layer.id,
                              {
                                props: {
                                  ...layer.props,
                                  strokeColor: c,
                                  strokeWidth: layer.props.strokeWidth > 0 ? layer.props.strokeWidth : 1,
                                },
                              }
                            )
                          }
                          favorites={favoriteColors}
                          onAddFavorite={onAddFavoriteColor}
                          onRemoveFavorite={onRemoveFavoriteColor}
                        />
                      </div>
                    )}
                    <GradientEditor
                      label={tr('선 그라데이션', 'Stroke Gradient')}
                      gradient={layer.props.strokeGradient}
                      baseColor={layer.props.strokeColor}
                      baseOpacity={layer.props.strokeOpacity ?? 1}
                      onChange={(g, commit) =>
                        onUpdateLayer(
                          layer.id,
                          {
                            props: {
                              ...layer.props,
                              strokeGradient: g,
                              strokeWidth: layer.props.strokeWidth > 0 ? layer.props.strokeWidth : 1,
                            },
                          },
                          commit
                        )
                      }
                      radialCenterActive={radialCenterEdit?.layerId === layer.id && radialCenterEdit.target === 'stroke'}
                      onToggleRadialCenter={() => onToggleRadialCenter?.(layer.id, 'stroke')}
                      rainbowStopsActive={rainbowStopsEdit?.layerId === layer.id && rainbowStopsEdit.target === 'stroke'}
                      onToggleRainbowStops={() => onToggleRainbowStops?.(layer.id, 'stroke')}
                      onActivateRainbowStops={() => onActivateRainbowStops?.(layer.id, 'stroke')}
                      favorites={favoriteColors}
                      onAddFavorite={onAddFavoriteColor}
                      onRemoveFavorite={onRemoveFavoriteColor}
                    />
                    <div className="slider-row">
                      <div className="slider-header">
                        <span>{tr('선 두께', 'Stroke Width')}</span>
                        <EditableNumberInput
                          value={layer.props.strokeWidth}
                          min={0}
                          style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                          onCommit={(val) =>
                            onUpdateLayer(layer.id, { props: { ...layer.props, strokeWidth: val } }, true)
                          }
                        />
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={40}
                        value={Math.min(40, layer.props.strokeWidth)}
                        onChange={(e) =>
                          onUpdateLayer(layer.id, { props: { ...layer.props, strokeWidth: Number(e.target.value) } })
                        }
                      />
                    </div>
                    <div className="slider-row">
                      <div className="slider-header">
                        <span>{tr('선 투명도', 'Stroke Opacity')}</span>
                        <EditableNumberInput
                          value={Math.round((layer.props.strokeOpacity ?? 1) * 100)}
                          min={0}
                          max={100}
                          style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                          onCommit={(val) =>
                            onUpdateLayer(layer.id, { props: { ...layer.props, strokeOpacity: Math.max(0, Math.min(1, val / 100)) } }, true)
                          }
                        />
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={Math.round((layer.props.strokeOpacity ?? 1) * 100)}
                        onChange={(e) =>
                          onUpdateLayer(layer.id, { props: { ...layer.props, strokeOpacity: Number(e.target.value) / 100 } })
                        }
                      />
                    </div>
                    {(layer.props.kind === 'rectangle' || layer.props.kind === 'ellipse' || layer.props.kind === 'triangle' || layer.props.kind === 'star') && (
                      <div className="field-row">
                        <span className="field-label">{tr('선 위치', 'Position')}</span>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4, width: 156 }}>
                          {(
                            [
                              { id: 'inside', label: tr('내부', 'In') },
                              { id: 'center', label: tr('중간', 'Mid') },
                              { id: 'outside', label: tr('외부', 'Out') },
                            ] as const
                          ).map((pos) => (
                            <button
                              key={pos.id}
                              type="button"
                              className={`btn btn-sm ${(layer.props.strokeAlign ?? 'center') === pos.id ? 'btn-active' : ''}`}
                              style={{ padding: '0 4px', fontSize: 12.5, height: 24 }}
                              onClick={() =>
                                onUpdateLayer(
                                  layer.id,
                                  {
                                    props: {
                                      ...layer.props,
                                      strokeAlign: pos.id,
                                      strokeWidth: layer.props.strokeWidth > 0 ? layer.props.strokeWidth : 1,
                                    },
                                  },
                                  true
                                )
                              }
                            >
                              {pos.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
                {layer.props.kind === 'polyline' && (
                  <>
                    <label className="field-row" style={{ cursor: 'pointer' }}>
                      <span>{tr('면 채우기', 'Fill')}</span>
                      <input
                        type="checkbox"
                        checked={layer.props.fillEnabled}
                        onChange={(e) =>
                          onUpdateLayer(layer.id, { props: { ...layer.props, fillEnabled: e.target.checked } }, true)
                        }
                      />
                    </label>
                    {layer.props.fillEnabled && (
                      <>
                        {!layer.props.fillGradient?.enabled && (
                          <div className="field-row">
                            <span className="field-label">{tr('면 색상', 'Fill Color')}</span>
                            <ColorPickerButton
                              color={layer.props.fillColor}
                              onChange={(c) => onUpdateLayer(layer.id, { props: { ...layer.props, fillColor: c } })}
                              favorites={favoriteColors}
                              onAddFavorite={onAddFavoriteColor}
                              onRemoveFavorite={onRemoveFavoriteColor}
                            />
                          </div>
                        )}
                        <GradientEditor
                          label={tr('면 그라데이션', 'Fill Gradient')}
                          gradient={layer.props.fillGradient}
                          baseColor={layer.props.fillColor}
                          baseOpacity={layer.props.fillOpacity ?? 1}
                          onChange={(g, commit) =>
                            onUpdateLayer(layer.id, { props: { ...layer.props, fillGradient: g } }, commit)
                          }
                          radialCenterActive={radialCenterEdit?.layerId === layer.id && radialCenterEdit.target === 'fill'}
                          onToggleRadialCenter={() => onToggleRadialCenter?.(layer.id, 'fill')}
                          rainbowStopsActive={rainbowStopsEdit?.layerId === layer.id && rainbowStopsEdit.target === 'fill'}
                          onToggleRainbowStops={() => onToggleRainbowStops?.(layer.id, 'fill')}
                          onActivateRainbowStops={() => onActivateRainbowStops?.(layer.id, 'fill')}
                          favorites={favoriteColors}
                          onAddFavorite={onAddFavoriteColor}
                          onRemoveFavorite={onRemoveFavoriteColor}
                        />
                        <div className="slider-row">
                          <div className="slider-header">
                            <span>{tr('면 투명도', 'Fill Opacity')}</span>
                            <EditableNumberInput
                              value={Math.round((layer.props.fillOpacity ?? 1) * 100)}
                              min={0}
                              max={100}
                              style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                              onCommit={(val) =>
                                onUpdateLayer(layer.id, { props: { ...layer.props, fillOpacity: Math.max(0, Math.min(1, val / 100)) } }, true)
                              }
                            />
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={Math.round((layer.props.fillOpacity ?? 1) * 100)}
                            onChange={(e) =>
                              onUpdateLayer(layer.id, { props: { ...layer.props, fillOpacity: Number(e.target.value) / 100 } }, false)
                            }
                          />
                        </div>
                      </>
                    )}
                  </>
                )}
                <div className="field-row">
                  <span className="field-label">{tr('선 스타일', 'Line Style')}</span>
                  <select
                    className="select"
                    style={{ width: 140 }}
                    value={layer.props.lineStyle ?? (layer.props.dashed ? 'dashed' : 'solid')}
                    onChange={(e) => {
                      const nextStyle = e.target.value as LineStyle;
                      onUpdateLayer(
                        layer.id,
                        { props: { ...layer.props, lineStyle: nextStyle, dashed: nextStyle !== 'solid' } },
                        true
                      );
                    }}
                  >
                    <option value="solid">{tr('실선', 'Solid')}</option>
                    <option value="dashed">{tr('점선', 'Dashed')}</option>
                    <option value="dotted">{tr('도트', 'Dotted')}</option>
                    <option value="dashDot">{tr('일점쇄선', 'Dash-Dot')}</option>
                  </select>
                </div>
                {(layer.props.kind === 'line' ||
                  layer.props.kind === 'arrow' ||
                  layer.props.kind === 'curvedArrow' ||
                  layer.props.kind === 'polyline') && (
                  <>
                    <div className="field-row">
                      <span className="field-label">{tr('시작 모양', 'Start Shape')}</span>
                      <select
                        className="select"
                        style={{ width: 140 }}
                        value={layer.props.arrowStart}
                        onChange={(e) =>
                          onUpdateLayer(layer.id, { props: { ...layer.props, arrowStart: e.target.value as ArrowStartStyle } }, true)
                        }
                      >
                        <option value="butt">{tr('직각', 'Flat')}</option>
                        <option value="round">{tr('라운드', 'Round')}</option>
                        <option value="dot">{tr('둥근 점', 'Dot')}</option>
                        <option value="triangle">{tr('삼각 화살촉', 'Triangle')}</option>
                        <option value="open">{tr('열린 화살촉', 'Open')}</option>
                        <option value="diamond">{tr('다이아몬드', 'Diamond')}</option>
                      </select>
                    </div>
                    <div className="field-row">
                      <span className="field-label">{tr('끝 모양', 'End Shape')}</span>
                      <select
                        className="select"
                        style={{ width: 140 }}
                        value={layer.props.arrowEnd}
                        onChange={(e) =>
                          onUpdateLayer(layer.id, { props: { ...layer.props, arrowEnd: e.target.value as ArrowEndStyle } }, true)
                        }
                      >
                        <option value="triangle">{tr('삼각 화살촉', 'Triangle')}</option>
                        <option value="open">{tr('열린 화살촉', 'Open')}</option>
                        <option value="openHalfTop">{tr('한쪽 열린 (위)', 'Open Half (Top)')}</option>
                        <option value="openHalfBottom">{tr('한쪽 열린 (아래)', 'Open Half (Bottom)')}</option>
                        <option value="diamond">{tr('다이아몬드', 'Diamond')}</option>
                        <option value="dot">{tr('둥근 점', 'Dot')}</option>
                        <option value="none">{tr('없음', 'None')}</option>
                      </select>
                    </div>
                    <div style={{ borderTop: '1px solid var(--border)', paddingTop: 6, marginTop: 2 }}>
                      <BrushStyleGrid
                        value={layer.props.brushStyle ?? 'round'}
                        onChange={(s) => onUpdateLayer(layer.id, { props: { ...layer.props, brushStyle: s } }, true)}
                        tr={tr}
                      />
                    </div>
                  </>
                )}
                {layer.props.kind === 'arrowStamp' && (
                  <>
                    <label className="field-row" style={{ cursor: 'pointer', borderTop: '1px solid var(--border)', paddingTop: 6 }}>
                      <span>{tr('배경 표시', 'Background')}</span>
                      <input
                        type="checkbox"
                        checked={Boolean(layer.props.stampBgEnabled)}
                        onChange={(e) =>
                          onUpdateLayer(layer.id, { props: { ...layer.props, stampBgEnabled: e.target.checked } }, true)
                        }
                      />
                    </label>
                    {layer.props.stampBgEnabled && (
                      <>
                        <div className="field-row">
                          <span className="field-label">{tr('배경 모양', 'Badge Shape')}</span>
                          <select
                            className="select"
                            value={layer.props.stampBgShape ?? 'circle'}
                            onChange={(e) =>
                              onUpdateLayer(
                                layer.id,
                                { props: { ...layer.props, stampBgShape: e.target.value as 'circle' | 'rounded' } },
                                true
                              )
                            }
                          >
                            <option value="circle">{tr('원형', 'Circle')}</option>
                            <option value="rounded">{tr('둥근 사각형', 'Rounded Square')}</option>
                          </select>
                        </div>
                        {!layer.props.fillGradient?.enabled && (
                          <div className="field-row">
                            <span className="field-label">{tr('배경 색', 'Background Color')}</span>
                            <ColorPickerButton
                              color={layer.props.stampBgColor ?? '#FFFFFF'}
                              onChange={(c) =>
                                onUpdateLayer(layer.id, { props: { ...layer.props, stampBgColor: c } })
                              }
                              favorites={favoriteColors}
                              onAddFavorite={onAddFavoriteColor}
                              onRemoveFavorite={onRemoveFavoriteColor}
                            />
                          </div>
                        )}
                        <GradientEditor
                          label={tr('배경 그라데이션', 'Background Gradient')}
                          gradient={layer.props.fillGradient}
                          baseColor={layer.props.stampBgColor ?? '#FFFFFF'}
                          baseOpacity={1}
                          onChange={(g, commit) =>
                            onUpdateLayer(layer.id, { props: { ...layer.props, fillGradient: g } }, commit)
                          }
                          radialCenterActive={radialCenterEdit?.layerId === layer.id && radialCenterEdit.target === 'fill'}
                          onToggleRadialCenter={() => onToggleRadialCenter?.(layer.id, 'fill')}
                          rainbowStopsActive={rainbowStopsEdit?.layerId === layer.id && rainbowStopsEdit.target === 'fill'}
                          onToggleRainbowStops={() => onToggleRainbowStops?.(layer.id, 'fill')}
                          onActivateRainbowStops={() => onActivateRainbowStops?.(layer.id, 'fill')}
                          favorites={favoriteColors}
                          onAddFavorite={onAddFavoriteColor}
                          onRemoveFavorite={onRemoveFavoriteColor}
                        />
                      </>
                    )}
                  </>
                )}
                <ShadowEditor
                  title={tr('그림자', 'Shadow')}
                  shadow={layer.props.shadow}
                  onChange={(next, commit) =>
                    onUpdateLayer(layer.id, { props: { ...layer.props, shadow: next } }, commit)
                  }
                  favorites={favoriteColors}
                  onAddFavorite={onAddFavoriteColor}
                  onRemoveFavorite={onRemoveFavoriteColor}
                />
              </div>
            )}

            {/* Arrow Stamps Catalog */}
            {(activeTool === 'arrow' ||
              activeTool === 'curvedArrow' ||
              (layer?.type === 'shape' &&
                (layer.props.kind === 'arrow' ||
                  layer.props.kind === 'curvedArrow' ||
                  layer.props.kind === 'arrowStamp'))) && (
              <div className="panel-card">
                <div className="panel-card-title">
                  <span>{tr('화살표 도장', 'Arrow Stamps')}</span>
                  <span style={{ fontWeight: 500, fontSize: 12.5 }}>{ARROW_STAMPS.length}</span>
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
                    gap: 4,
                    padding: 2,
                  }}
                >
                  {ARROW_STAMPS.map((stamp) => {
                    const isSelected = pendingStampId
                      ? pendingStampId === stamp.id
                      : layer?.type === 'shape' &&
                        layer.props.kind === 'arrowStamp' &&
                        layer.props.stampIcon === stamp.id;
                    return (
                      <button
                        key={stamp.id}
                        type="button"
                        className={`btn btn-sm ${isSelected ? 'btn-active' : ''}`}
                        style={{
                          height: 34,
                          padding: 0,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                        title={tr(stamp.nameKo, stamp.nameEn)}
                        onClick={() => {
                          if (onSelectPendingStamp) {
                            onSelectPendingStamp(stamp.id);
                          } else if (layer?.type === 'shape' && layer.props.kind === 'arrowStamp') {
                            onUpdateLayer(layer.id, { props: { ...layer.props, stampIcon: stamp.id } }, true);
                          } else {
                            onInsertArrowStamp(stamp.id);
                          }
                        }}
                      >
                        <svg
                          viewBox="0 0 24 24"
                          width={17}
                          height={17}
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={2}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          {stamp.circle && <circle cx={stamp.circle.cx} cy={stamp.circle.cy} r={stamp.circle.r} />}
                          {stamp.rect && (
                            <rect
                              x={stamp.rect.x}
                              y={stamp.rect.y}
                              width={stamp.rect.width}
                              height={stamp.rect.height}
                              rx={stamp.rect.rx}
                            />
                          )}
                          {stamp.paths.map((d, idx) => (
                            <path key={idx} d={d} />
                          ))}
                        </svg>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Text Properties (quick access in Props tab) */}
            {layer?.type === 'text' && (
              <div className="panel-card">
                <div className="panel-card-title">{tr('글자 속성', 'Text Properties')}</div>
                <div className="slider-row">
                  <div className="slider-header">
                    <span>{tr('글자 크기', 'Font Size')}</span>
                    <EditableNumberInput
                      value={layer.props.style.fontSize}
                      min={12}
                      max={600}
                      style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                      onCommit={(val) => {
                        const nextStyle = { ...layer.props.style, fontSize: val };
                        const bounds = computeAutoTextBounds(layer, layer.props.text, nextStyle, { shrinkWidth: false });
                        onUpdateLayer(layer.id, { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height, props: { ...layer.props, ...(bounds.autoWrap !== undefined ? { autoWrap: bounds.autoWrap } : {}), style: nextStyle } }, true);
                      }}
                    />
                  </div>
                  <input
                    type="range"
                    min={12}
                    max={Math.max(280, layer.props.style.fontSize)}
                    value={layer.props.style.fontSize}
                    onChange={(e) => {
                      const nextStyle = { ...layer.props.style, fontSize: Number(e.target.value) };
                      const bounds = computeAutoTextBounds(layer, layer.props.text, nextStyle, { shrinkWidth: false });
                      onUpdateLayer(layer.id, { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height, props: { ...layer.props, ...(bounds.autoWrap !== undefined ? { autoWrap: bounds.autoWrap } : {}), style: nextStyle } });
                    }}
                  />
                </div>
                <div className="slider-row">
                  <div className="slider-header">
                    <span>{tr('자간', 'Letter Spacing')}</span>
                    <EditableNumberInput
                      value={layer.props.style.letterSpacing}
                      min={-15}
                      max={40}
                      style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                      onCommit={(val) => {
                        const nextStyle = { ...layer.props.style, letterSpacing: val };
                        const bounds = computeAutoTextBounds(layer, layer.props.text, nextStyle, { shrinkWidth: false });
                        onUpdateLayer(layer.id, { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height, props: { ...layer.props, ...(bounds.autoWrap !== undefined ? { autoWrap: bounds.autoWrap } : {}), style: nextStyle } }, true);
                      }}
                    />
                  </div>
                  <input
                    type="range"
                    min={-15}
                    max={40}
                    value={layer.props.style.letterSpacing}
                    onChange={(e) => {
                      const nextStyle = { ...layer.props.style, letterSpacing: Number(e.target.value) };
                      const bounds = computeAutoTextBounds(layer, layer.props.text, nextStyle, { shrinkWidth: false });
                      onUpdateLayer(layer.id, { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height, props: { ...layer.props, ...(bounds.autoWrap !== undefined ? { autoWrap: bounds.autoWrap } : {}), style: nextStyle } });
                    }}
                  />
                </div>
                <div className="slider-row">
                  <div className="slider-header">
                    <span>{tr('줄간격', 'Line Height')}</span>
                    <EditableNumberInput
                      value={Number((layer.props.style.lineHeight ?? 1.2).toFixed(2))}
                      min={0.5}
                      max={3}
                      allowFloat
                      style={{ width: 54, padding: '2px 5px', fontSize: 12.5 }}
                      onCommit={(val) => {
                        const nextStyle = { ...layer.props.style, lineHeight: val };
                        const bounds = computeAutoTextBounds(layer, layer.props.text, nextStyle, { shrinkWidth: false });
                        onUpdateLayer(layer.id, { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height, props: { ...layer.props, ...(bounds.autoWrap !== undefined ? { autoWrap: bounds.autoWrap } : {}), style: nextStyle } }, true);
                      }}
                    />
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={3}
                    step={0.05}
                    value={layer.props.style.lineHeight ?? 1.2}
                    onChange={(e) => {
                      const nextStyle = { ...layer.props.style, lineHeight: Number(e.target.value) };
                      const bounds = computeAutoTextBounds(layer, layer.props.text, nextStyle, { shrinkWidth: false });
                      onUpdateLayer(layer.id, { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height, props: { ...layer.props, ...(bounds.autoWrap !== undefined ? { autoWrap: bounds.autoWrap } : {}), style: nextStyle } });
                    }}
                  />
                </div>
              </div>
            )}

            {/* Clipart Properties */}
            {layer?.type === 'clipart' && (
              <div className="panel-card">
                <div className="panel-card-title">{tr('클립아트 옵션', 'Clipart Options')}</div>
                <label className="field-row" style={{ cursor: 'pointer' }}>
                  <span>{tr('단색 틴트 변경', 'Color Tint')}</span>
                  <input
                    type="checkbox"
                    checked={layer.props.tintEnabled}
                    onChange={(e) => onUpdateLayer(layer.id, { props: { ...layer.props, tintEnabled: e.target.checked } }, true)}
                  />
                </label>
                {layer.props.tintEnabled && (
                  <div className="field-row">
                    <span className="field-label">{tr('틴트 색상', 'Tint Color')}</span>
                    <ColorPickerButton
                      color={layer.props.tintColor}
                      onChange={(c) => onUpdateLayer(layer.id, { props: { ...layer.props, tintColor: c } })}
                      favorites={favoriteColors}
                      onAddFavorite={onAddFavoriteColor}
                      onRemoveFavorite={onRemoveFavoriteColor}
                    />
                  </div>
                )}
                <div className="grid-2">
                  <button type="button" className={`btn btn-sm ${layer.props.flipX ? 'btn-active' : ''}`} onClick={() => onUpdateLayer(layer.id, { props: { ...layer.props, flipX: !layer.props.flipX } }, true)}>
                    <FlipHorizontal size={12} /> {tr('좌우 반전', 'Flip H')}
                  </button>
                  <button type="button" className={`btn btn-sm ${layer.props.flipY ? 'btn-active' : ''}`} onClick={() => onUpdateLayer(layer.id, { props: { ...layer.props, flipY: !layer.props.flipY } }, true)}>
                    <FlipVertical size={12} /> {tr('상하 반전', 'Flip V')}
                  </button>
                </div>
                <ShadowEditor
                  title={tr('그림자', 'Shadow')}
                  shadow={layer.props.shadow}
                  onChange={(next, commit) =>
                    onUpdateLayer(layer.id, { props: { ...layer.props, shadow: next } }, commit)
                  }
                  favorites={favoriteColors}
                  onAddFavorite={onAddFavoriteColor}
                  onRemoveFavorite={onRemoveFavoriteColor}
                />
              </div>
            )}
          </>
        )}

        {/* === BACKGROUND TAB === */}
        {tab === 'bg' && (
          <>
            {/* Canvas Background Card (always easy to reach; moves below selected layer props) */}
            <div className="panel-card">
              <div className="panel-card-title">{tr('캔버스 배경', 'Canvas Background')} (2560 × 1440)</div>
              <div className="grid-4">
                {(['solid', 'gradient', 'image', 'transparent'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`btn btn-sm ${doc.background.mode === m ? 'btn-active' : ''}`}
                    style={{ padding: '0 4px' }}
                    onClick={() => onUpdateBackground({ ...doc.background, mode: m })}
                  >
                    {m === 'solid'
                      ? tr('단색', 'Solid')
                      : m === 'gradient'
                        ? tr('그라데이션', 'Grad')
                        : m === 'image'
                          ? tr('이미지', 'Image')
                          : tr('투명', 'None')}
                  </button>
                ))}
              </div>
              {doc.background.mode !== 'transparent' && doc.background.mode !== 'image' && (
                <div className="field-row">
                  <span className="field-label">{doc.background.mode === 'solid' ? tr('배경색', 'Color') : tr('시작색', 'Start')}</span>
                  <ColorPickerButton
                    color={doc.background.color1}
                    onChange={(c) => onUpdateBackground({ ...doc.background, color1: c })}
                    favorites={favoriteColors}
                    onAddFavorite={onAddFavoriteColor}
                    onRemoveFavorite={onRemoveFavoriteColor}
                  />
                </div>
              )}
              {doc.background.mode === 'gradient' && (
                <>
                  <div className="field-row">
                    <span className="field-label">{tr('끝색', 'End')}</span>
                    <ColorPickerButton
                      color={doc.background.color2}
                      onChange={(c) => onUpdateBackground({ ...doc.background, color2: c })}
                      favorites={favoriteColors}
                      onAddFavorite={onAddFavoriteColor}
                      onRemoveFavorite={onRemoveFavoriteColor}
                    />
                  </div>
                  <div className="slider-row">
                    <div className="slider-header">
                      <span>{tr('그라데이션 각도', 'Gradient Angle')}</span>
                      <EditableNumberInput
                        value={Math.round(doc.background.gradientAngle)}
                        min={0}
                        max={360}
                        style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                        onCommit={(val) => onUpdateBackground({ ...doc.background, gradientAngle: val }, true)}
                      />
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={360}
                      value={doc.background.gradientAngle}
                      onChange={(e) => onUpdateBackground({ ...doc.background, gradientAngle: Number(e.target.value) }, false)}
                    />
                  </div>
                </>
              )}

              {/* Background Image Import & Sample Buttons */}
              {doc.background.mode === 'image' && (
                <div className="grid-2" style={{ gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ width: '100%' }}
                    onClick={onImportBackgroundImage}
                  >
                    <ImagePlus size={13} />
                    {doc.background.image?.src
                      ? tr('이미지 변경', 'Replace')
                      : tr('이미지 불러오기', 'Import')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{ width: '100%' }}
                    onClick={onOpenSampleBg}
                  >
                    <ImageIcon size={13} />
                    {tr('이미지 보관함', 'Image Library')}
                  </button>
                </div>
              )}

              {/* Background Image Fine-Tuning */}
              {(doc.background.mode === 'image' || doc.background.image?.src) && !doc.background.image?.src && (
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)', textAlign: 'center', padding: '10px 6px' }}>
                  {tr('배경으로 사용할 이미지를 불러오세요.', 'Import an image to use as the background.')}
                </div>
              )}
              {doc.background.image?.src && (() => {
                const bgImg = doc.background.image;
                const bgRot = bgImg.rotation ?? 0;
                const bgAdj: ShapeImageAdjustments = bgImg.photoAdjustments ?? defaultShapeImageAdjustments();
                const updateBgImg = (patch: Partial<NonNullable<BannerDocument['background']['image']>>, commit = false) => {
                  onUpdateBackground(
                    {
                      ...doc.background,
                      image: { ...bgImg, ...patch },
                    },
                    commit
                  );
                };
                const updateBgAdj = (patch: Partial<ShapeImageAdjustments>, commit = false) => {
                  updateBgImg({ photoAdjustments: { ...bgAdj, ...patch } }, commit);
                };
                const applyBgPreset = (presetId: string) => {
                  const preset = PHOTO_COLOR_PRESETS.find((p) => p.id === presetId);
                  if (!preset) return;
                  updateBgImg(
                    {
                      photoAdjustments: {
                        ...defaultShapeImageAdjustments(),
                        ...preset.values,
                        presetId,
                      },
                    },
                    true
                  );
                };
                return (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                      paddingTop: 8,
                      marginTop: 4,
                      borderTop: '1px solid var(--border)',
                    }}
                  >
                    <div className="panel-card-title">
                      <span>{tr('배경 세부 조절', 'Background Photo')}</span>
                      <button
                        type="button"
                        className="btn btn-icon btn-sm"
                        style={{ width: 22, height: 22 }}
                        title={tr('크기·위치·회전 초기화', 'Reset transform')}
                        onClick={() => updateBgImg({ scale: 1, offsetX: 0, offsetY: 0, rotation: 0 }, true)}
                      >
                        <RotateCcw size={11} />
                      </button>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <div
                        style={{
                          width: 44,
                          height: 26,
                          borderRadius: 4,
                          overflow: 'hidden',
                          border: '1px solid var(--border-strong)',
                          flexShrink: 0,
                          background: 'var(--bg-input)',
                        }}
                      >
                        <img
                          src={bgImg.src}
                          alt=""
                          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                        />
                      </div>
                      <span
                        style={{
                          flex: 1,
                          minWidth: 0,
                          fontSize: 12.5,
                          color: 'var(--text-secondary)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                        title={bgImg.name}
                      >
                        {bgImg.name}
                      </span>
                      <button type="button" className="btn btn-sm" onClick={onRemoveFromBackground}>
                        <ImageMinus size={12} /> {tr('배경에서 빼기', 'Detach')}
                      </button>
                    </div>

                    {/* Size, Position & Rotation */}
                    <div className="slider-row">
                      <div className="slider-header">
                        <span>{tr('크기 (배율 %)', 'Scale (%)')}</span>
                        <EditableNumberInput
                          value={Math.round((bgImg.scale ?? 1) * 100)}
                          min={20}
                          max={400}
                          style={{ width: 54, padding: '2px 5px', fontSize: 12.5 }}
                          onCommit={(val) => updateBgImg({ scale: Math.max(0.2, Math.min(4, val / 100)) }, true)}
                        />
                      </div>
                      <input
                        type="range"
                        min={20}
                        max={400}
                        value={Math.round((bgImg.scale ?? 1) * 100)}
                        onChange={(e) => updateBgImg({ scale: Number(e.target.value) / 100 }, false)}
                      />
                    </div>

                    <div className="grid-2">
                      <div className="slider-row">
                        <div className="slider-header">
                          <span>{tr('위치 X', 'Offset X')}</span>
                          <EditableNumberInput
                            value={Math.round(bgImg.offsetX ?? 0)}
                            min={-2560}
                            max={2560}
                            style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                            onCommit={(val) => updateBgImg({ offsetX: val }, true)}
                          />
                        </div>
                        <input
                          type="range"
                          min={-1500}
                          max={1500}
                          value={Math.max(-1500, Math.min(1500, Math.round(bgImg.offsetX ?? 0)))}
                          onChange={(e) => updateBgImg({ offsetX: Number(e.target.value) }, false)}
                        />
                      </div>
                      <div className="slider-row">
                        <div className="slider-header">
                          <span>{tr('위치 Y', 'Offset Y')}</span>
                          <EditableNumberInput
                            value={Math.round(bgImg.offsetY ?? 0)}
                            min={-1440}
                            max={1440}
                            style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                            onCommit={(val) => updateBgImg({ offsetY: val }, true)}
                          />
                        </div>
                        <input
                          type="range"
                          min={-1000}
                          max={1000}
                          value={Math.max(-1000, Math.min(1000, Math.round(bgImg.offsetY ?? 0)))}
                          onChange={(e) => updateBgImg({ offsetY: Number(e.target.value) }, false)}
                        />
                      </div>
                    </div>

                    <div
                      style={{
                        fontSize: 12.5,
                        color: 'var(--text-muted)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                      title={tr('⌘(Ctrl) 키를 누른 채 캔버스에서 배경을 드래그해 이동 및 크기 조절', 'Hold ⌘(Ctrl) and drag on the canvas to move or resize background')}
                    >
                      {tr('⌘(Ctrl) 누른 채 캔버스에서 배경 이동 · 크기 조절', 'Hold ⌘(Ctrl) to drag & resize background on canvas')}
                    </div>

                    <div className="slider-row">
                      <div className="slider-header">
                        <span>{tr('회전 (°)', 'Rotation (°)')}</span>
                        <EditableNumberInput
                          value={Math.round(bgRot)}
                          min={-180}
                          max={180}
                          style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                          onCommit={(val) => updateBgImg({ rotation: val }, true)}
                        />
                      </div>
                      <input
                        type="range"
                        min={-180}
                        max={180}
                        value={bgRot}
                        onChange={(e) => updateBgImg({ rotation: Number(e.target.value) }, false)}
                      />
                    </div>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '82px minmax(0, 1fr)',
                        gap: 8,
                        alignItems: 'center',
                      }}
                    >
                      <div />
                      <div className="grid-2">
                        <button
                          type="button"
                          className="btn btn-sm"
                          title={tr('-90° 회전', 'Rotate -90°')}
                          onClick={() =>
                            updateBgImg({ rotation: ((((bgRot - 90 + 180) % 360) + 360) % 360) - 180 }, true)
                          }
                        >
                          <RotateCcw size={11} /> -90°
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          title={tr('+90° 회전', 'Rotate +90°')}
                          onClick={() =>
                            updateBgImg({ rotation: ((((bgRot + 90 + 180) % 360) + 360) % 360) - 180 }, true)
                          }
                        >
                          <RotateCw size={11} /> +90°
                        </button>
                      </div>
                    </div>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '82px minmax(0, 1fr)',
                        gap: 8,
                        alignItems: 'center',
                      }}
                    >
                      <span className="field-label">{tr('반전', 'Flip')}</span>
                      <div className="grid-2">
                        <button
                          type="button"
                          className={`btn btn-sm ${bgImg.flipX ? 'btn-active' : ''}`}
                          onClick={() => updateBgImg({ flipX: !bgImg.flipX }, true)}
                        >
                          <FlipHorizontal size={12} /> {tr('좌우 반전', 'Flip H')}
                        </button>
                        <button
                          type="button"
                          className={`btn btn-sm ${bgImg.flipY ? 'btn-active' : ''}`}
                          onClick={() => updateBgImg({ flipY: !bgImg.flipY }, true)}
                        >
                          <FlipVertical size={12} /> {tr('상하 반전', 'Flip V')}
                        </button>
                      </div>
                    </div>

                    <div className="slider-row">
                      <div className="slider-header">
                        <span>{tr('투명도', 'Opacity')}</span>
                        <EditableNumberInput
                          value={Math.round((bgImg.opacity ?? 1) * 100)}
                          min={0}
                          max={100}
                          style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                          onCommit={(val) => updateBgImg({ opacity: Math.max(0, Math.min(1, val / 100)) }, true)}
                        />
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={Math.round((bgImg.opacity ?? 1) * 100)}
                        onChange={(e) => updateBgImg({ opacity: Number(e.target.value) / 100 }, false)}
                      />
                    </div>

                    <div className="slider-row">
                      <div className="slider-header">
                        <span>{tr('흐림 (블러)', 'Blur')}</span>
                        <EditableNumberInput
                          value={Math.round(bgImg.adjustments?.blur ?? 0)}
                          min={0}
                          max={40}
                          style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                          onCommit={(val) =>
                            updateBgImg(
                              {
                                adjustments: {
                                  ...(bgImg.adjustments ?? defaultAdjustments()),
                                  blur: Math.max(0, Math.min(40, val)),
                                },
                              },
                              true
                            )
                          }
                        />
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={40}
                        value={Math.round(bgImg.adjustments?.blur ?? 0)}
                        onChange={(e) =>
                          updateBgImg(
                            {
                              adjustments: {
                                ...(bgImg.adjustments ?? defaultAdjustments()),
                                blur: Number(e.target.value),
                              },
                            },
                            false
                          )
                        }
                      />
                    </div>

                    <div className="field-row">
                      <span className="field-label">{tr('배경색', 'Background Color')}</span>
                      <ColorPickerButton
                        color={bgImg.bgColor || '#000000'}
                        onChange={(c) => updateBgImg({ bgColor: c }, false)}
                        favorites={favoriteColors}
                        onAddFavorite={onAddFavoriteColor}
                        onRemoveFavorite={onRemoveFavoriteColor}
                      />
                    </div>

                    {/* Color / B&W */}
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                        paddingTop: 6,
                        borderTop: '1px solid var(--border)',
                      }}
                    >
                      <div className="panel-card-title">{tr('칼라 / 흑백', 'Color / B&W')}</div>
                      <div className="grid-2">
                        <button
                          type="button"
                          className={`btn btn-sm ${bgAdj.colorMode === 'color' ? 'btn-active' : ''}`}
                          onClick={() => updateBgAdj({ colorMode: 'color' }, true)}
                        >
                          {tr('칼라', 'Color')}
                        </button>
                        <button
                          type="button"
                          className={`btn btn-sm ${bgAdj.colorMode === 'bw' ? 'btn-active' : ''}`}
                          onClick={() => updateBgAdj({ colorMode: 'bw' }, true)}
                        >
                          {tr('흑백', 'B&W')}
                        </button>
                      </div>
                    </div>

                    {/* Photo Color Tone Presets */}
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                        paddingTop: 6,
                        borderTop: '1px solid var(--border)',
                      }}
                    >
                      <div className="panel-card-title">{tr('사진 색감 프리셋', 'Photo Tone Presets')}</div>
                      <div className="grid-3" style={{ gap: 5 }}>
                        {PHOTO_COLOR_PRESETS.map((preset) => {
                          const active = bgAdj.presetId === preset.id;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => applyBgPreset(preset.id)}
                              className={`btn btn-sm ${active ? 'btn-active' : ''}`}
                              style={{
                                height: 'auto',
                                padding: '5px 4px',
                                flexDirection: 'column',
                                gap: 4,
                                fontSize: 12.5,
                              }}
                            >
                              <span
                                style={{
                                  width: '100%',
                                  height: 14,
                                  borderRadius: 3,
                                  background: preset.swatch,
                                  border: '1px solid rgba(255,255,255,0.2)',
                                }}
                              />
                              <span>{getPhotoPresetName(preset.id, preset.name, lang)}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Levels & Tone Adjustments */}
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                        paddingTop: 6,
                        borderTop: '1px solid var(--border)',
                      }}
                    >
                      <div className="panel-card-title">
                        <span>{tr('레벨 조정', 'Tone & Levels')}</span>
                        <button
                          type="button"
                          className="btn btn-icon btn-sm"
                          style={{ width: 22, height: 22 }}
                          title={tr('보정 값 초기화', 'Reset adjustments')}
                          onClick={() => updateBgAdj(defaultShapeImageAdjustments(), true)}
                        >
                          <RotateCcw size={11} />
                        </button>
                      </div>
                      {(
                        [
                          ['shadows', tr('어두운 영역 보정', 'Shadows'), -100, 100],
                          ['highlights', tr('밝은 영역 보정', 'Highlights'), -100, 100],
                          ['brightness', tr('전체 밝기 보정', 'Brightness'), -100, 100],
                          ['saturation', tr('색농도 보정', 'Saturation'), -100, 100],
                          ['sharpness', tr('선명도 보정', 'Sharpness'), 0, 100],
                        ] as const
                      ).map(([key, label, min, max]) => (
                        <div key={key} className="slider-row">
                          <div className="slider-header">
                            <span>{label}</span>
                            <EditableNumberInput
                              value={bgAdj[key]}
                              min={min}
                              max={max}
                              style={{ width: 48, padding: '2px 4px', fontSize: 12.5 }}
                              onCommit={(val) => updateBgAdj({ [key]: val }, true)}
                            />
                          </div>
                          <input
                            type="range"
                            min={min}
                            max={max}
                            value={bgAdj[key]}
                            onChange={(e) => updateBgAdj({ [key]: Number(e.target.value) }, false)}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>

          </>
        )}

        {/* === ADJUST TAB (Levels, Curves, Basic Color) === */}
        {tab === 'adjust' && (
          <>
            {layer?.type !== 'image' ? (
              <div className="panel-card" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 20 }}>
                {tr(
                  '이미지 레이어를 선택하면 기본 보정, 레벨(Levels), 커브(Curves)를 편집할 수 있습니다.',
                  'Select an image layer to adjust color, Levels, and Curves.'
                )}
              </div>
            ) : (
              <>
                <div className="panel-card">
                  <div className="panel-card-title">
                    <span>{tr('기본 이미지 보정', 'Basic Adjustments')}</span>
                    <button
                      type="button"
                      className="btn btn-icon btn-sm"
                      style={{ width: 22, height: 22 }}
                      title={tr('모든 보정 초기화', 'Reset all adjustments')}
                      onClick={() => onUpdateLayer(layer.id, { props: { ...layer.props, adjustments: defaultAdjustments() } }, true)}
                    >
                      <RotateCcw size={11} />
                    </button>
                  </div>
                  {(
                    [
                      ['brightness', tr('밝기', 'Brightness'), -100, 100],
                      ['contrast', tr('대비', 'Contrast'), -100, 100],
                      ['saturation', tr('채도', 'Saturation'), -100, 100],
                      ['hue', tr('색조', 'Hue'), -180, 180],
                      ['temperature', tr('색온도', 'Temperature'), -100, 100],
                      ['blur', tr('흐림 (블러)', 'Blur'), 0, 30],
                      ['vignette', tr('비네팅', 'Vignette'), 0, 100],
                    ] as const
                  ).map(([key, label, min, max]) => (
                    <div key={key} className="slider-row">
                      <div className="slider-header">
                        <span>{label}</span>
                        <EditableNumberInput
                          value={layer.props.adjustments[key]}
                          min={min}
                          max={max}
                          style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                          onCommit={(val) =>
                            onUpdateLayer(
                              layer.id,
                              {
                                props: {
                                  ...layer.props,
                                  adjustments: { ...layer.props.adjustments, [key]: val },
                                },
                              },
                              true
                            )
                          }
                        />
                      </div>
                      <input
                        type="range"
                        min={min}
                        max={max}
                        value={layer.props.adjustments[key]}
                        onChange={(e) =>
                          onUpdateLayer(layer.id, {
                            props: {
                              ...layer.props,
                              adjustments: { ...layer.props.adjustments, [key]: Number(e.target.value) },
                            },
                          })
                        }
                      />
                    </div>
                  ))}
                </div>

                <LevelsCurvesPanel
                  imageSrc={layer.props.src}
                  adjustments={layer.props.adjustments}
                  onChange={(next) =>
                    onUpdateLayer(layer.id, { props: { ...layer.props, adjustments: next } })
                  }
                />
              </>
            )}
          </>
        )}

        {/* === TEXT TAB === */}
        {tab === 'text' && (() => {
          const isTextLayer = layer?.type === 'text';
          const showTextProps = isTextLayer || activeTool === 'text';
          const textStyle = isTextLayer ? layer.props.style : textDefaults;
          const textPresetId = isTextLayer ? layer.props.presetId : textDefaultPresetId;
          const updateTextStyle = (
            patch: Partial<TextStyleConfig>,
            opts?: { commit?: boolean; autoBounds?: boolean; shrinkWidth?: boolean; presetId?: string }
          ) => {
            const targetFamily = patch.fontFamily ?? textStyle.fontFamily;
            const normalizedPatch =
              patch.fontWeight !== undefined
                ? { ...patch, fontWeight: normalizeWeightForFont(targetFamily, patch.fontWeight, embeddedFonts) }
                : patch;
            if (isTextLayer) {
              const nextStyle = { ...layer.props.style, ...normalizedPatch };
              const bounds = opts?.autoBounds
                ? computeAutoTextBounds(layer, layer.props.text, nextStyle, { shrinkWidth: opts.shrinkWidth ?? false })
                : null;
              onUpdateLayer(
                layer.id,
                {
                  ...(bounds ? { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height } : {}),
                  props: {
                    ...layer.props,
                    ...(opts?.presetId !== undefined ? { presetId: opts.presetId } : {}),
                    ...(bounds?.autoWrap !== undefined ? { autoWrap: bounds.autoWrap } : {}),
                    style: nextStyle,
                  },
                },
                opts?.commit
              );
            } else {
              onChangeTextDefaults(normalizedPatch, opts?.presetId);
            }
          };

          const renderTextSubTabs = () => (
            <div className="text-subtabs" role="tablist" aria-label={tr('글자 설정 메뉴', 'Text Settings Menu')}>
              <button
                type="button"
                role="tab"
                aria-selected={textSubTab === 'font'}
                className={`text-subtab ${textSubTab === 'font' ? 'active' : ''}`}
                onClick={() => setTextSubTab('font')}
              >
                {tr('글꼴 설정', 'Font')}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={textSubTab === 'typography'}
                className={`text-subtab ${textSubTab === 'typography' ? 'active' : ''}`}
                onClick={() => setTextSubTab('typography')}
              >
                {tr('타이포그래피', 'Typography')}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={textSubTab === 'style'}
                className={`text-subtab ${textSubTab === 'style' ? 'active' : ''}`}
                onClick={() => setTextSubTab('style')}
              >
                {tr('글자 스타일', 'Style')}
              </button>
            </div>
          );

          const renderTypographyGallery = () => (
            <div className="panel-card typography-fill-card">
              <div className="panel-card-title">
                {tr(`타이포그래피 조합 (${TYPOGRAPHY_PRESETS.length})`, `Typography Templates (${TYPOGRAPHY_PRESETS.length})`)}
              </div>
              <div className="typography-fill-grid">
                {TYPOGRAPHY_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    title={lang === 'ko' ? `${preset.nameKo} 추가` : `Add ${preset.nameEn}`}
                    onClick={() => onInsertTypographyPreset(preset.id)}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      height: 92,
                      minHeight: 92,
                      flexShrink: 0,
                      padding: 0,
                      borderRadius: 6,
                      border:
                        activeTypoPreviewId === preset.id
                          ? '2px solid var(--accent)'
                          : '1px solid var(--border-strong)',
                      background: 'var(--bg-elevated)',
                      overflow: 'hidden',
                      cursor: 'pointer',
                      textAlign: 'center',
                      transition: 'border-color 0.15s, transform 0.1s',
                    }}
                  >
                    <div
                      style={{
                        width: '100%',
                        height: 66,
                        flexShrink: 0,
                        background: preset.cardBg,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 1,
                        padding: '4px 6px',
                        overflow: 'hidden',
                      }}
                    >
                      {preset.previewRows.map((row, ri) => (
                        <div
                          key={ri}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 3,
                            lineHeight: 1.05,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {row.map((seg, si) => (
                            <span
                              key={si}
                              style={{
                                color: seg.color,
                                fontFamily: seg.fontFamily ? `"${seg.fontFamily}", "Noto Sans KR", sans-serif` : undefined,
                                fontSize: seg.fontSize,
                                fontWeight: seg.fontWeight ?? 800,
                                fontStyle: seg.italic ? 'italic' : 'normal',
                                letterSpacing: seg.letterSpacing ?? -0.5,
                                background: seg.boxBg,
                                border: seg.boxBorder,
                                borderRadius: seg.boxRadius ?? 0,
                                padding: seg.boxPadding,
                                textShadow: seg.shadowColor,
                                WebkitTextStroke: seg.strokeColor ? `0.8px ${seg.strokeColor}` : undefined,
                                transform: `translate(${seg.offsetX ?? 0}px, ${seg.offsetY ?? 0}px) rotate(${seg.rotate ?? 0}deg)`,
                                display: 'inline-block',
                              }}
                            >
                              {seg.text}
                            </span>
                          ))}
                        </div>
                      ))}
                    </div>
                    <span
                      style={{
                        fontSize: 12.5,
                        color: 'var(--text-secondary)',
                        padding: '4px 6px',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {lang === 'ko' ? preset.nameKo : preset.nameEn}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          );

          const renderTextStylePreview = (preset: TextPreset) => {
            const st = preset.style;
            const customFillGrad = st.fillGradient?.enabled ? st.fillGradient : null;
            const useGrad = Boolean(customFillGrad || (st.useGradient && st.gradientColorEnd));
            const gradAngle = st.gradientAngle ?? 180;
            const fgColor = st.color ?? '#FFFFFF';
            const gradCss = customFillGrad
              ? buildCssGradient(customFillGrad)
              : `linear-gradient(${gradAngle}deg, ${fgColor}, ${st.gradientColorEnd})`;
            const fontWeight = st.fontWeight ?? 800;
            const italic = st.italic ?? false;
            const fontFamily = st.fontFamily
              ? `"${st.fontFamily}", "Noto Sans KR", sans-serif`
              : '"Noto Sans KR", sans-serif';

            const strokeW = st.strokeEnabled ? Math.max(0.8, Math.min(3.5, (st.strokeWidth ?? 4) * 0.25)) : 0;
            const strokeColor = st.strokeColor ?? '#000000';

            let shadowCss: string | undefined;
            if (st.shadowEnabled) {
              const ox = Math.round((st.shadowOffsetX ?? 0) * 0.45);
              const oy = Math.round((st.shadowOffsetY ?? 4) * 0.45);
              const blur = Math.max(2, Math.round((st.shadowBlur ?? 12) * 0.45));
              const col = st.shadowColor ?? 'rgba(0,0,0,0.75)';
              shadowCss = `${ox}px ${oy}px ${blur}px ${col}`;
            }

            const boxBg = st.boxEnabled ? (st.boxColor ?? '#E62E2D') : undefined;
            const boxRadius = st.boxEnabled
              ? (st.boxRadius ?? 0) >= 999
                ? 999
                : Math.round((st.boxRadius ?? 0) * 0.55)
              : undefined;
            const boxBorder =
              st.boxEnabled && st.boxBorderEnabled
                ? `${Math.max(1, Math.min(3, (st.boxBorderWidth ?? 2) * 0.6))}px ${st.boxBorderStyle ?? 'solid'} ${st.boxBorderColor ?? '#FFFFFF'}`
                : undefined;

            const cardBg = preset.id === 'none' ? '#1E2028' : '#16181F';

            return (
              <div
                style={{
                  width: '100%',
                  height: 66,
                  flexShrink: 0,
                  background: cardBg,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '4px 6px',
                  overflow: 'hidden',
                }}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: boxBg,
                    border: boxBorder,
                    borderRadius: boxRadius,
                    padding: st.boxEnabled ? '5px 12px' : '2px 4px',
                    filter: useGrad && shadowCss ? `drop-shadow(${shadowCss})` : undefined,
                  }}
                >
                  <span
                    style={{
                      fontFamily,
                      fontSize: 18,
                      fontWeight,
                      fontStyle: italic ? 'italic' : 'normal',
                      letterSpacing: -0.4,
                      lineHeight: 1.1,
                      whiteSpace: 'nowrap',
                      ...(useGrad
                        ? {
                            background: gradCss,
                            WebkitBackgroundClip: 'text',
                            backgroundClip: 'text',
                            WebkitTextFillColor: 'transparent',
                            color: 'transparent',
                          }
                        : {
                            color: fgColor,
                          }),
                      WebkitTextStroke: strokeW > 0 ? `${strokeW}px ${strokeColor}` : undefined,
                      paintOrder: strokeW > 0 ? 'stroke fill' : undefined,
                      textShadow: !useGrad ? shadowCss : undefined,
                    }}
                  >
                    {lang === 'ko' ? 'Aa 가나' : 'Aa Text'}
                  </span>
                </span>
              </div>
            );
          };

          if (textSubTab === 'typography') {
            return (
              <>
                {renderTextSubTabs()}
                {renderTypographyGallery()}
              </>
            );
          }

          if (!showTextProps) {
            return (
              <>
                {renderTextSubTabs()}
                <div className="panel-card" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 16 }}>
                  {tr(
                    '글자 레이어를 선택하거나 타이포그래피 탭에서 조합을 클릭해 바로 추가하세요.',
                    'Select a text layer or insert a template from the Typography tab.'
                  )}
                </div>
              </>
            );
          }

          if (textSubTab === 'style') {
            return (
              <>
                {renderTextSubTabs()}
                {/* Text Style Presets */}
                <div className="panel-card">
                  <div className="panel-card-title">{tr('글자 스타일 프리셋', 'Text Style Presets')}</div>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                      gridAutoRows: 'max-content',
                      alignContent: 'start',
                      gap: 6,
                    }}
                  >
                    {allPresets.map((preset) => {
                      const pName = getPresetDisplayName(preset.id, preset.name, lang);
                      const isActive = textPresetId === preset.id;
                      return (
                        <div key={preset.id} style={{ position: 'relative', minWidth: 0 }}>
                          <button
                            type="button"
                            title={pName}
                            onClick={() => updateTextStyle({ extraStrokes: [], ...preset.style }, { commit: true, presetId: preset.id })}
                            style={{
                              width: '100%',
                              display: 'flex',
                              flexDirection: 'column',
                              height: 92,
                              minHeight: 92,
                              padding: 0,
                              borderRadius: 6,
                              border: isActive
                                ? '2px solid var(--accent)'
                                : '1px solid var(--border-strong)',
                              background: 'var(--bg-elevated)',
                              overflow: 'hidden',
                              cursor: 'pointer',
                              textAlign: 'center',
                              transition: 'border-color 0.15s, transform 0.1s',
                            }}
                          >
                            {renderTextStylePreview(preset)}
                            <span
                              style={{
                                fontSize: 12.5,
                                color: 'var(--text-secondary)',
                                padding: '4px 6px',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                width: '100%',
                              }}
                            >
                              {pName}
                            </span>
                          </button>
                          {!preset.isBuiltin && (
                            <button
                              type="button"
                              className="btn btn-icon btn-sm"
                              style={{
                                position: 'absolute',
                                top: 4,
                                right: 4,
                                width: 20,
                                height: 20,
                                padding: 0,
                                background: 'rgba(18, 20, 26, 0.8)',
                                border: '1px solid var(--border-strong)',
                                color: 'var(--accent-text)',
                              }}
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteTextPreset(preset.id);
                              }}
                              title={tr('사용자 프리셋 삭제', 'Delete custom preset')}
                            >
                              <Trash2 size={10} />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <div style={{ display: 'flex', gap: 5, marginTop: 4 }}>
                    <input
                      className="input"
                      style={{ flex: 1 }}
                      placeholder={tr('현재 스타일을 사용자 프리셋으로 등록', 'Save current style as preset')}
                      value={newPresetName}
                      onChange={(e) => setNewPresetName(e.target.value)}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === 'Enter' && newPresetName.trim()) {
                          e.preventDefault();
                          onSaveTextPreset(newPresetName.trim(), { ...textStyle });
                          setNewPresetName('');
                          e.currentTarget.blur();
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      disabled={!newPresetName.trim()}
                      onClick={() => {
                        onSaveTextPreset(newPresetName.trim(), { ...textStyle });
                        setNewPresetName('');
                      }}
                    >
                      <Plus size={12} /> {tr('등록', 'Save')}
                    </button>
                  </div>
                </div>
              </>
            );
          }

          return (
              <>
                {renderTextSubTabs()}
                {isTextLayer && (
                  <div className="panel-card">
                    <div className="panel-card-title">{tr('내용', 'Content')}</div>
                    <textarea
                      className="textarea"
                      rows={3}
                      value={layer.props.text}
                      placeholder={tr('글자를 입력하세요', 'Enter your text')}
                      onPaste={() => {
                        textPasteRef.current = true;
                      }}
                      onChange={(e) => {
                        const nextText = e.target.value;
                        const isPaste = textPasteRef.current;
                        textPasteRef.current = false;
                        const bounds = computeAutoTextBounds(layer, nextText, layer.props.style, {
                          shrinkWidth: true,
                          clampToCanvas: true,
                          isPaste,
                        });
                        onUpdateLayer(layer.id, {
                          x: bounds.x,
                          y: bounds.y,
                          width: bounds.width,
                          height: bounds.height,
                          props: {
                            ...layer.props,
                            text: nextText,
                            ...(bounds.autoWrap !== undefined ? { autoWrap: bounds.autoWrap } : {}),
                          },
                        });
                      }}
                    />
                  </div>
                )}

                {/* Font & Size */}
                <div className="panel-card">
                  <div className="panel-card-title">{tr('글꼴 · 크기', 'Font & Size')}</div>
                  <FontDropdown
                    embeddedCategories={embeddedFonts}
                    currentFamily={textStyle.fontFamily}
                    currentDisplayName={textStyle.fontDisplayName || textStyle.fontFamily}
                    onPreviewFont={onPreviewFont}
                    onCommitFont={onCommitFont}
                    onCancelPreview={onCancelFontPreview}
                    onDownloadGoogleFont={onDownloadGoogleFont}
                    onDeleteGoogleFont={onDeleteGoogleFont}
                  />
                  <div className="slider-row">
                    <div className="slider-header">
                      <span>{tr('글자 크기', 'Font Size')}</span>
                      <EditableNumberInput
                        value={textStyle.fontSize}
                        min={12}
                        max={600}
                        style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                        onCommit={(val) => updateTextStyle({ fontSize: val }, { commit: true, autoBounds: true, shrinkWidth: false })}
                      />
                    </div>
                    <input
                      type="range"
                      min={12}
                      max={Math.max(280, textStyle.fontSize)}
                      value={textStyle.fontSize}
                      onChange={(e) => updateTextStyle({ fontSize: Number(e.target.value) }, { autoBounds: true, shrinkWidth: false })}
                    />
                  </div>
                  <div className="field-row">
                    <span className="field-label">{tr('글자 굵기', 'Font Weight')}</span>
                    <div style={{ display: 'flex', gap: 4, flex: 1 }}>
                      {(() => {
                        const supportedWeights = getFontSupportedWeights(textStyle.fontFamily, embeddedFonts);
                        const currentWeight = normalizeWeightForFont(
                          textStyle.fontFamily,
                          textStyle.fontWeight,
                          embeddedFonts
                        );
                        return (
                          <select
                            className="select"
                            style={{ flex: 1 }}
                            value={currentWeight}
                            onChange={(e) => updateTextStyle({ fontWeight: Number(e.target.value) }, { commit: true })}
                          >
                            {supportedWeights.map((w) => (
                              <option key={w} value={w}>
                                {FONT_WEIGHT_LABELS[w] ?? String(w)}
                              </option>
                            ))}
                          </select>
                        );
                      })()}
                      <button
                        type="button"
                        title={tr('기울임 (Italic)', 'Italic')}
                        aria-label={tr('기울임 (Italic)', 'Italic')}
                        className={`btn btn-sm ${textStyle.italic ? 'btn-active' : ''}`}
                        style={{ width: 32, padding: 0, flexShrink: 0 }}
                        onClick={() => updateTextStyle({ italic: !textStyle.italic }, { commit: true })}
                      >
                        <Italic size={14} />
                      </button>
                    </div>
                  </div>
                  {isTextLayer && (
                    <div className="slider-row">
                      <div className="slider-header">
                        <span>{tr('회전 각도', 'Rotation')}</span>
                        <EditableNumberInput
                          value={Math.round(layer.rotation ?? 0)}
                          min={-180}
                          max={180}
                          style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                          onCommit={(val) => onUpdateLayer(layer.id, { rotation: val }, true)}
                        />
                      </div>
                      <input
                        type="range"
                        min={-180}
                        max={180}
                        value={Math.round(layer.rotation ?? 0)}
                        onChange={(e) => onUpdateLayer(layer.id, { rotation: Number(e.target.value) })}
                      />
                    </div>
                  )}
                  <div className="field-row">
                    <span className="field-label">{tr('정렬', 'Align')}</span>
                    <div className="grid-4" style={{ gap: 4 }}>
                      {(
                        [
                          { id: 'left', icon: AlignLeft, label: tr('왼쪽 정렬', 'Align Left') },
                          { id: 'center', icon: AlignCenter, label: tr('가운데 정렬', 'Align Center') },
                          { id: 'right', icon: AlignRight, label: tr('오른쪽 정렬', 'Align Right') },
                          { id: 'justify', icon: AlignJustify, label: tr('양쪽 균등 정렬', 'Justify') },
                        ] as const
                      ).map(({ id, icon: Icon, label }) => (
                        <button
                          key={id}
                          type="button"
                          title={label}
                          aria-label={label}
                          className={`btn btn-sm ${textStyle.align === id ? 'btn-active' : ''}`}
                          style={{ padding: '0 8px' }}
                          onClick={() => updateTextStyle({ align: id }, { commit: true })}
                        >
                          <Icon size={14} />
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="slider-row">
                    <div className="slider-header">
                      <span>{tr('자간', 'Letter Spacing')}</span>
                      <EditableNumberInput
                        value={textStyle.letterSpacing}
                        min={-15}
                        max={40}
                        style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                        onCommit={(val) => updateTextStyle({ letterSpacing: val }, { commit: true, autoBounds: true, shrinkWidth: false })}
                      />
                    </div>
                    <input
                      type="range"
                      min={-15}
                      max={40}
                      value={textStyle.letterSpacing}
                      onChange={(e) => updateTextStyle({ letterSpacing: Number(e.target.value) }, { autoBounds: true, shrinkWidth: false })}
                    />
                  </div>
                  <div className="slider-row">
                    <div className="slider-header">
                      <span>{tr('줄간격', 'Line Height')}</span>
                      <EditableNumberInput
                        value={Number((textStyle.lineHeight ?? 1.2).toFixed(2))}
                        min={0.5}
                        max={3}
                        allowFloat
                        style={{ width: 54, padding: '2px 5px', fontSize: 12.5 }}
                        onCommit={(val) => updateTextStyle({ lineHeight: val }, { commit: true, autoBounds: true, shrinkWidth: false })}
                      />
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={3}
                      step={0.05}
                      value={textStyle.lineHeight ?? 1.2}
                      onChange={(e) => updateTextStyle({ lineHeight: Number(e.target.value) }, { autoBounds: true, shrinkWidth: false })}
                    />
                  </div>
                </div>

                {/* Color, Stroke, Shadow, Box */}
                <div className="panel-card">
                  <div className="panel-card-title">{tr('색상 · 외곽선 · 그림자 · 배경 박스', 'Color · Stroke · Shadow · Box')}</div>
                  {(() => {
                    const parsedText = parseColor(textStyle.color || '#FFFFFF');
                    const textColorOpacity =
                      textStyle.colorOpacity !== undefined ? textStyle.colorOpacity : parsedText.a;
                    const normalizedFillGrad = getNormalizedTextFillGradientForEditor(textStyle);
                    const fillGradEnabled = Boolean(normalizedFillGrad?.enabled);
                    return (
                      <>
                        {!fillGradEnabled && (
                          <div className="field-row">
                            <span className="field-label">{tr('글자색', 'Text Color')}</span>
                            <ColorPickerButton
                              color={textStyle.color}
                              onChange={(c) => updateTextStyle({ color: c })}
                              favorites={favoriteColors}
                              onAddFavorite={onAddFavoriteColor}
                              onRemoveFavorite={onRemoveFavoriteColor}
                            />
                          </div>
                        )}
                        <GradientEditor
                          label={tr('글자 그라데이션', 'Text Gradient')}
                          gradient={normalizedFillGrad}
                          baseColor={textStyle.color}
                          baseOpacity={textColorOpacity}
                          defaultEndColor={textStyle.gradientColorEnd || '#FFD400'}
                          onChange={(g, commit) =>
                            updateTextStyle(
                              { fillGradient: g, useGradient: g.enabled, gradientAngle: g.angle },
                              { commit }
                            )
                          }
                          radialCenterActive={
                            isTextLayer && radialCenterEdit?.layerId === layer.id && radialCenterEdit.target === 'fill'
                          }
                          onToggleRadialCenter={
                            isTextLayer ? () => onToggleRadialCenter?.(layer.id, 'fill') : undefined
                          }
                          rainbowStopsActive={
                            isTextLayer && rainbowStopsEdit?.layerId === layer.id && rainbowStopsEdit.target === 'fill'
                          }
                          onToggleRainbowStops={
                            isTextLayer ? () => onToggleRainbowStops?.(layer.id, 'fill') : undefined
                          }
                          onActivateRainbowStops={
                            isTextLayer ? () => onActivateRainbowStops?.(layer.id, 'fill') : undefined
                          }
                          favorites={favoriteColors}
                          onAddFavorite={onAddFavoriteColor}
                          onRemoveFavorite={onRemoveFavoriteColor}
                        />
                        <div className="slider-row">
                          <div className="slider-header">
                            <span>{tr('투명도', 'Opacity')}</span>
                            <EditableNumberInput
                              value={Math.round(textColorOpacity * 100)}
                              min={0}
                              max={100}
                              style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                              onCommit={(val) => updateTextStyle({ colorOpacity: val / 100 }, { commit: true })}
                            />
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={Math.round(textColorOpacity * 100)}
                            onChange={(e) => updateTextStyle({ colorOpacity: Number(e.target.value) / 100 })}
                          />
                        </div>
                      </>
                    );
                  })()}

                  {(() => {
                    const extraStrokes = (textStyle.extraStrokes ?? []).slice(0, 2);
                    const allStrokes: TextStrokeItem[] = [
                      {
                        enabled: true,
                        color: textStyle.strokeColor || '#000000',
                        width: textStyle.strokeWidth ?? 4,
                        opacity: textStyle.strokeOpacity,
                        gradient: textStyle.strokeGradient,
                      },
                      ...extraStrokes,
                    ];

                    const commitStrokes = (nextList: TextStrokeItem[], commit = false) => {
                      const trimmed = nextList.slice(0, 3);
                      if (trimmed.length === 0) {
                        updateTextStyle({ strokeEnabled: false, extraStrokes: [] }, { commit: true });
                        return;
                      }
                      const [first, ...rest] = trimmed;
                      updateTextStyle(
                        {
                          strokeColor: first.color,
                          strokeWidth: first.width,
                          strokeOpacity: first.opacity,
                          strokeGradient: first.gradient,
                          extraStrokes: rest,
                        },
                        { commit }
                      );
                    };

                    const patchStrokeAt = (idx: number, patch: Partial<TextStrokeItem>, commit = false) => {
                      const nextList = allStrokes.map((item, i) => (i === idx ? { ...item, ...patch } : item));
                      commitStrokes(nextList, commit);
                    };

                    const moveStroke = (idx: number, dir: -1 | 1) => {
                      const targetIdx = idx + dir;
                      if (targetIdx < 0 || targetIdx >= allStrokes.length) return;
                      const nextList = [...allStrokes];
                      const tmp = nextList[idx];
                      nextList[idx] = nextList[targetIdx];
                      nextList[targetIdx] = tmp;
                      commitStrokes(nextList, true);
                    };

                    const removeStroke = (idx: number) => {
                      const nextList = allStrokes.filter((_, i) => i !== idx);
                      commitStrokes(nextList, true);
                    };

                    const addStroke = () => {
                      if (allStrokes.length >= 3) return;
                      const prev = allStrokes[allStrokes.length - 1];
                      const prevParsed = parseColor(prev?.color || '#000000');
                      const prevLum = 0.299 * prevParsed.r + 0.587 * prevParsed.g + 0.114 * prevParsed.b;
                      const nextColor =
                        allStrokes.length === 2
                          ? prevLum > 140
                            ? '#000000'
                            : '#E62E2D'
                          : prevLum > 140
                            ? '#000000'
                            : '#FFFFFF';
                      const nextList: TextStrokeItem[] = [
                        ...allStrokes,
                        {
                          enabled: true,
                          color: nextColor,
                          width: Math.max(4, Math.min(12, prev?.width ?? 6)),
                          opacity: 1,
                        },
                      ];
                      commitStrokes(nextList, true);
                    };

                    const strokeTargets: GradientEditTarget[] = ['stroke', 'stroke-1', 'stroke-2'];

                    return (
                      <>
                        <div className="field-row">
                          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                            <input
                              type="checkbox"
                              checked={textStyle.strokeEnabled}
                              onChange={(e) => updateTextStyle({ strokeEnabled: e.target.checked }, { commit: true })}
                            />
                            <span>{tr('외곽선', 'Stroke')}</span>
                          </label>
                          {textStyle.strokeEnabled && allStrokes.length < 3 && (
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={addStroke}
                              style={{ height: 22, padding: '0 7px', fontSize: 11.5 }}
                            >
                              <Plus size={12} />
                              {tr(`추가 (${allStrokes.length}/3)`, `Add (${allStrokes.length}/3)`)}
                            </button>
                          )}
                        </div>
                        {textStyle.strokeEnabled && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                            {allStrokes.map((sItem, idx) => {
                              const parsedStroke = parseColor(sItem.color || '#000000');
                              const strokeOpacity =
                                sItem.opacity !== undefined ? sItem.opacity : parsedStroke.a;
                              const targetKey = strokeTargets[idx];
                              const posHint =
                                allStrokes.length === 1
                                  ? ''
                                  : idx === 0
                                    ? tr(' (안쪽)', ' (Inner)')
                                    : idx === allStrokes.length - 1
                                      ? tr(' (바깥쪽)', ' (Outer)')
                                      : tr(' (중간)', ' (Mid)');

                              return (
                                <div
                                  key={idx}
                                  style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 6,
                                    padding: allStrokes.length > 1 ? '8px' : 0,
                                    borderRadius: 6,
                                    background: allStrokes.length > 1 ? 'rgba(255,255,255,0.03)' : 'transparent',
                                    border:
                                      allStrokes.length > 1 ? '1px solid var(--border-subtle, rgba(255,255,255,0.08))' : 'none',
                                  }}
                                >
                                  {allStrokes.length > 1 && (
                                    <div
                                      style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: 6,
                                      }}
                                    >
                                      <span
                                        style={{
                                          fontSize: 11.5,
                                          fontWeight: 600,
                                          color: 'var(--text-secondary)',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: 6,
                                        }}
                                      >
                                        <span
                                          style={{
                                            width: 10,
                                            height: 10,
                                            borderRadius: '50%',
                                            background: sItem.gradient?.enabled
                                              ? buildCssGradient(sItem.gradient)
                                              : sItem.color,
                                            border: '1px solid rgba(255,255,255,0.35)',
                                            display: 'inline-block',
                                            flexShrink: 0,
                                          }}
                                        />
                                        {tr(`외곽선 ${idx + 1}`, `Stroke ${idx + 1}`)}
                                        {posHint}
                                      </span>
                                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                                        <button
                                          type="button"
                                          className="btn btn-icon btn-sm"
                                          disabled={idx === 0}
                                          title={tr('안쪽으로 이동', 'Move inward')}
                                          onClick={() => moveStroke(idx, -1)}
                                          style={{ width: 22, height: 22 }}
                                        >
                                          <ChevronUp size={13} />
                                        </button>
                                        <button
                                          type="button"
                                          className="btn btn-icon btn-sm"
                                          disabled={idx === allStrokes.length - 1}
                                          title={tr('바깥쪽으로 이동', 'Move outward')}
                                          onClick={() => moveStroke(idx, 1)}
                                          style={{ width: 22, height: 22 }}
                                        >
                                          <ChevronDown size={13} />
                                        </button>
                                        <button
                                          type="button"
                                          className="btn btn-icon btn-sm"
                                          title={tr('외곽선 삭제', 'Remove stroke')}
                                          onClick={() => removeStroke(idx)}
                                          style={{ width: 22, height: 22, color: 'var(--danger, #f87171)' }}
                                        >
                                          <Trash2 size={12} />
                                        </button>
                                      </div>
                                    </div>
                                  )}
                                  {!sItem.gradient?.enabled && (
                                    <div className="field-row">
                                      <span className="field-label">{tr('외곽선 색', 'Stroke Color')}</span>
                                      <ColorPickerButton
                                        color={sItem.color}
                                        onChange={(c) => patchStrokeAt(idx, { color: c })}
                                        favorites={favoriteColors}
                                        onAddFavorite={onAddFavoriteColor}
                                        onRemoveFavorite={onRemoveFavoriteColor}
                                      />
                                    </div>
                                  )}
                                  <GradientEditor
                                    label={tr('외곽선 그라데이션', 'Stroke Gradient')}
                                    gradient={sItem.gradient}
                                    baseColor={sItem.color}
                                    baseOpacity={strokeOpacity}
                                    onChange={(g, commit) => patchStrokeAt(idx, { gradient: g }, commit)}
                                    radialCenterActive={
                                      isTextLayer &&
                                      radialCenterEdit?.layerId === layer.id &&
                                      radialCenterEdit.target === targetKey
                                    }
                                    onToggleRadialCenter={
                                      isTextLayer ? () => onToggleRadialCenter?.(layer.id, targetKey) : undefined
                                    }
                                    rainbowStopsActive={
                                      isTextLayer &&
                                      rainbowStopsEdit?.layerId === layer.id &&
                                      rainbowStopsEdit.target === targetKey
                                    }
                                    onToggleRainbowStops={
                                      isTextLayer ? () => onToggleRainbowStops?.(layer.id, targetKey) : undefined
                                    }
                                    onActivateRainbowStops={
                                      isTextLayer ? () => onActivateRainbowStops?.(layer.id, targetKey) : undefined
                                    }
                                    favorites={favoriteColors}
                                    onAddFavorite={onAddFavoriteColor}
                                    onRemoveFavorite={onRemoveFavoriteColor}
                                  />
                                  <div className="slider-row">
                                    <div className="slider-header">
                                      <span>{tr('외곽선 두께', 'Stroke Width')}</span>
                                      <EditableNumberInput
                                        value={sItem.width}
                                        min={1}
                                        max={24}
                                        style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                                        onCommit={(val) => patchStrokeAt(idx, { width: val }, true)}
                                      />
                                    </div>
                                    <input
                                      type="range"
                                      min={1}
                                      max={24}
                                      value={sItem.width}
                                      onChange={(e) => patchStrokeAt(idx, { width: Number(e.target.value) })}
                                    />
                                  </div>
                                  <div className="slider-row">
                                    <div className="slider-header">
                                      <span>{tr('외곽선 투명도', 'Stroke Opacity')}</span>
                                      <EditableNumberInput
                                        value={Math.round(strokeOpacity * 100)}
                                        min={0}
                                        max={100}
                                        style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                                        onCommit={(val) => patchStrokeAt(idx, { opacity: val / 100 }, true)}
                                      />
                                    </div>
                                    <input
                                      type="range"
                                      min={0}
                                      max={100}
                                      value={Math.round(strokeOpacity * 100)}
                                      onChange={(e) => patchStrokeAt(idx, { opacity: Number(e.target.value) / 100 })}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                            {allStrokes.length < 3 && (
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={addStroke}
                                style={{ width: '100%' }}
                              >
                                <Plus size={13} />
                                {tr(
                                  `외곽선 추가 (${allStrokes.length}/3)`,
                                  `Add Stroke (${allStrokes.length}/3)`
                                )}
                              </button>
                            )}
                          </div>
                        )}
                      </>
                    );
                  })()}

                  <label className="field-row" style={{ cursor: 'pointer' }}>
                    <span>{tr('그림자', 'Shadow')}</span>
                    <input
                      type="checkbox"
                      checked={textStyle.shadowEnabled}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        const patch: Partial<TextStyleConfig> = { shadowEnabled: checked };
                        if (checked && textStyle.shadowAngle === undefined) {
                          patch.shadowAngle = 45;
                        }
                        updateTextStyle(patch, { commit: true });
                      }}
                    />
                  </label>
                  {textStyle.shadowEnabled && (() => {
                    const sh = resolveTextShadow(textStyle);
                    const updateShadow = (
                      patch: Partial<{
                        mode: 'directional' | 'ambient';
                        colorHex: string;
                        opacity: number;
                        distance: number;
                        size: number;
                        angle: number;
                        blur: number;
                      }>,
                      commit = false
                    ) => {
                      const nextMode = patch.mode ?? sh.mode;
                      const nextOpacity = patch.opacity ?? sh.opacity;
                      const nextDistance = patch.distance ?? sh.distance;
                      const nextSize = patch.size ?? sh.size;
                      const nextAngle = patch.angle ?? sh.angle;
                      const nextBlur = patch.blur ?? sh.blur;
                      const rgb = parseColor(patch.colorHex ?? sh.colorHex);
                      const nextColor = rgbaToCss({ r: rgb.r, g: rgb.g, b: rgb.b, a: nextOpacity });
                      const rad = (nextAngle * Math.PI) / 180;
                      const ox = nextMode === 'ambient' ? 0 : Math.round(Math.cos(rad) * nextDistance);
                      const oy = nextMode === 'ambient' ? 0 : Math.round(Math.sin(rad) * nextDistance);
                      updateTextStyle(
                        {
                          shadowMode: nextMode,
                          shadowColor: nextColor,
                          shadowOpacity: nextOpacity,
                          shadowDistance: nextDistance,
                          shadowSize: nextSize,
                          shadowAngle: nextAngle,
                          shadowBlur: nextBlur,
                          shadowOffsetX: ox,
                          shadowOffsetY: oy,
                        },
                        { commit }
                      );
                    };
                    return (
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 8,
                          padding: '8px 0 4px 8px',
                          borderLeft: '2px solid var(--border-strong)',
                        }}
                      >
                        <div className="grid-2">
                          <button
                            type="button"
                            className={`btn btn-sm ${sh.mode === 'directional' ? 'btn-active' : ''}`}
                            onClick={() => updateShadow({ mode: 'directional' }, true)}
                          >
                            {tr('일반 그림자', 'Drop Shadow')}
                          </button>
                          <button
                            type="button"
                            className={`btn btn-sm ${sh.mode === 'ambient' ? 'btn-active' : ''}`}
                            onClick={() => updateShadow({ mode: 'ambient' }, true)}
                          >
                            {tr('퍼지는 그림자', 'Ambient Glow')}
                          </button>
                        </div>
                        <div className="field-row">
                          <span className="field-label">{tr('그림자 색상', 'Shadow Color')}</span>
                          <ColorPickerButton
                            color={sh.colorHex}
                            onChange={(c) => updateShadow({ colorHex: c })}
                            favorites={favoriteColors}
                            onAddFavorite={onAddFavoriteColor}
                            onRemoveFavorite={onRemoveFavoriteColor}
                          />
                        </div>
                        <div className="slider-row">
                          <div className="slider-header">
                            <span>{tr('그림자 투명도', 'Shadow Opacity')}</span>
                            <EditableNumberInput
                              value={Math.round(sh.opacity * 100)}
                              min={0}
                              max={100}
                              style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                              onCommit={(val) => updateShadow({ opacity: val / 100 }, true)}
                            />
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={Math.round(sh.opacity * 100)}
                            onChange={(e) => updateShadow({ opacity: Number(e.target.value) / 100 })}
                          />
                        </div>
                        {sh.mode === 'directional' && (
                          <>
                            <div className="slider-row">
                              <div className="slider-header">
                                <span>{tr('거리', 'Distance')}</span>
                                <EditableNumberInput
                                  value={sh.distance}
                                  min={0}
                                  max={120}
                                  style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                                  onCommit={(val) => updateShadow({ distance: val }, true)}
                                />
                              </div>
                              <input
                                type="range"
                                min={0}
                                max={120}
                                value={sh.distance}
                                onChange={(e) => updateShadow({ distance: Number(e.target.value) })}
                              />
                            </div>
                            <div className="slider-row">
                              <div className="slider-header">
                                <span>{tr('방향 (각도)', 'Angle')}</span>
                                <EditableNumberInput
                                  value={Math.round(sh.angle)}
                                  min={0}
                                  max={360}
                                  style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                                  onCommit={(val) => updateShadow({ angle: val }, true)}
                                />
                              </div>
                              <input
                                type="range"
                                min={0}
                                max={360}
                                value={Math.round(sh.angle)}
                                onChange={(e) => updateShadow({ angle: Number(e.target.value) })}
                              />
                            </div>
                          </>
                        )}
                        <div className="slider-row">
                          <div className="slider-header">
                            <span>{tr('크기', 'Size')}</span>
                            <EditableNumberInput
                              value={sh.size}
                              min={0}
                              max={60}
                              style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                              onCommit={(val) => updateShadow({ size: val }, true)}
                            />
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={60}
                            value={sh.size}
                            onChange={(e) => updateShadow({ size: Number(e.target.value) })}
                          />
                        </div>
                        <div className="slider-row">
                          <div className="slider-header">
                            <span>{tr('퍼짐 정도', 'Blur')}</span>
                            <EditableNumberInput
                              value={sh.blur}
                              min={0}
                              max={100}
                              style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                              onCommit={(val) => updateShadow({ blur: val }, true)}
                            />
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={sh.blur}
                            onChange={(e) => updateShadow({ blur: Number(e.target.value) })}
                          />
                        </div>
                      </div>
                    );
                  })()}
                  <label className="field-row" style={{ cursor: 'pointer' }}>
                    <span>{tr('배경 박스', 'Background Box')}</span>
                    <input
                      type="checkbox"
                      checked={textStyle.boxEnabled}
                      onChange={(e) => updateTextStyle({ boxEnabled: e.target.checked }, { commit: true })}
                    />
                  </label>
                  {textStyle.boxEnabled && (() => {
                    const st = textStyle;
                    const parsedBox = parseColor(st.boxColor || '#E62E2D');
                    const boxColorHex = rgbaToHex({ r: parsedBox.r, g: parsedBox.g, b: parsedBox.b, a: 1 }, false);
                    const boxOpacity = st.boxOpacity !== undefined ? st.boxOpacity : parsedBox.a;
                    const parsedBorder = parseColor(st.boxBorderColor || '#FFFFFF');
                    const borderColorHex = rgbaToHex({ r: parsedBorder.r, g: parsedBorder.g, b: parsedBorder.b, a: 1 }, false);
                    const borderOpacity = st.boxBorderOpacity !== undefined ? st.boxBorderOpacity : parsedBorder.a;
                    const borderStyle = st.boxBorderStyle ?? 'solid';
                    const borderPos = st.boxBorderPosition ?? 'center';
                    const updateBoxStyle = (patch: Partial<typeof st>, commit = false) => {
                      updateTextStyle(patch, { commit, autoBounds: true, shrinkWidth: false });
                    };
                    return (
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 8,
                          padding: '8px 0 4px 8px',
                          borderLeft: '2px solid var(--border-strong)',
                        }}
                      >
                        <div className="field-row">
                          <span className="field-label">{tr('박스 색', 'Box Color')}</span>
                          <ColorPickerButton
                            color={boxColorHex}
                            onChange={(c) => {
                              const rgb = parseColor(c);
                              updateBoxStyle({
                                boxColor: rgbaToCss({ r: rgb.r, g: rgb.g, b: rgb.b, a: boxOpacity }),
                              });
                            }}
                            favorites={favoriteColors}
                            onAddFavorite={onAddFavoriteColor}
                            onRemoveFavorite={onRemoveFavoriteColor}
                          />
                        </div>
                        <div className="slider-row">
                          <div className="slider-header">
                            <span>{tr('박스 투명도', 'Box Opacity')}</span>
                            <EditableNumberInput
                              value={Math.round(boxOpacity * 100)}
                              min={0}
                              max={100}
                              style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                              onCommit={(val) => {
                                const nextOp = val / 100;
                                updateBoxStyle({
                                  boxOpacity: nextOp,
                                  boxColor: rgbaToCss({ r: parsedBox.r, g: parsedBox.g, b: parsedBox.b, a: nextOp }),
                                }, true);
                              }}
                            />
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={Math.round(boxOpacity * 100)}
                            onChange={(e) => {
                              const nextOp = Number(e.target.value) / 100;
                              updateBoxStyle({
                                boxOpacity: nextOp,
                                boxColor: rgbaToCss({ r: parsedBox.r, g: parsedBox.g, b: parsedBox.b, a: nextOp }),
                              });
                            }}
                          />
                        </div>
                        <div className="slider-row">
                          <div className="slider-header">
                            <span>{tr('모서리 라운드', 'Corner Radius')}</span>
                            <EditableNumberInput
                              value={st.boxRadius}
                              min={0}
                              max={200}
                              style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                              onCommit={(val) => updateBoxStyle({ boxRadius: val }, true)}
                            />
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={200}
                            value={Math.min(200, st.boxRadius)}
                            onChange={(e) => updateBoxStyle({ boxRadius: Number(e.target.value) })}
                          />
                        </div>
                        <div className="grid-2">
                          <div className="slider-row">
                            <div className="slider-header">
                              <span>{tr('좌우 여백', 'Padding X')}</span>
                              <EditableNumberInput
                                value={st.boxPaddingX}
                                min={0}
                                max={120}
                                style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                                onCommit={(val) => updateBoxStyle({ boxPaddingX: val }, true)}
                              />
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={120}
                              value={st.boxPaddingX}
                              onChange={(e) => updateBoxStyle({ boxPaddingX: Number(e.target.value) })}
                            />
                          </div>
                          <div className="slider-row">
                            <div className="slider-header">
                              <span>{tr('상하 여백', 'Padding Y')}</span>
                              <EditableNumberInput
                                value={st.boxPaddingY}
                                min={0}
                                max={80}
                                style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                                onCommit={(val) => updateBoxStyle({ boxPaddingY: val }, true)}
                              />
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={80}
                              value={st.boxPaddingY}
                              onChange={(e) => updateBoxStyle({ boxPaddingY: Number(e.target.value) })}
                            />
                          </div>
                        </div>
                        <div className="slider-row">
                          <div className="slider-header">
                            <span>{tr('글자 세로 위치', 'Text Vertical Offset')}</span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                              {(st.boxTextOffsetY ?? 0) !== 0 && (
                                <button
                                  type="button"
                                  className="btn btn-icon btn-sm"
                                  style={{ width: 20, height: 20 }}
                                  title={tr('세로 위치 초기화', 'Reset vertical offset')}
                                  onClick={() => updateBoxStyle({ boxTextOffsetY: 0 }, true)}
                                >
                                  <RotateCcw size={10} />
                                </button>
                              )}
                              <EditableNumberInput
                                value={st.boxTextOffsetY ?? 0}
                                min={-40}
                                max={40}
                                style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                                onCommit={(val) => updateBoxStyle({ boxTextOffsetY: val }, true)}
                              />
                            </div>
                          </div>
                          <input
                            type="range"
                            min={-40}
                            max={40}
                            value={st.boxTextOffsetY ?? 0}
                            onChange={(e) => updateBoxStyle({ boxTextOffsetY: Number(e.target.value) })}
                          />
                        </div>

                        <label className="field-row" style={{ cursor: 'pointer', paddingTop: 4, borderTop: '1px solid var(--border)' }}>
                          <span>{tr('테두리', 'Border')}</span>
                          <input
                            type="checkbox"
                            checked={st.boxBorderEnabled}
                            onChange={(e) => updateBoxStyle({ boxBorderEnabled: e.target.checked }, true)}
                          />
                        </label>
                        {st.boxBorderEnabled && (
                          <div
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 8,
                              padding: '6px 0 2px 8px',
                              borderLeft: '2px solid var(--border)',
                            }}
                          >
                            <div className="field-row">
                              <span className="field-label">{tr('테두리 색상', 'Border Color')}</span>
                              <ColorPickerButton
                                color={borderColorHex}
                                onChange={(c) => {
                                  const rgb = parseColor(c);
                                  updateBoxStyle({
                                    boxBorderColor: rgbaToCss({ r: rgb.r, g: rgb.g, b: rgb.b, a: borderOpacity }),
                                  });
                                }}
                                favorites={favoriteColors}
                                onAddFavorite={onAddFavoriteColor}
                                onRemoveFavorite={onRemoveFavoriteColor}
                              />
                            </div>
                            <div className="slider-row">
                              <div className="slider-header">
                                <span>{tr('두께', 'Width')}</span>
                                <EditableNumberInput
                                  value={st.boxBorderWidth}
                                  min={1}
                                  max={40}
                                  style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                                  onCommit={(val) => updateBoxStyle({ boxBorderWidth: val }, true)}
                                />
                              </div>
                              <input
                                type="range"
                                min={1}
                                max={40}
                                value={st.boxBorderWidth}
                                onChange={(e) => updateBoxStyle({ boxBorderWidth: Number(e.target.value) })}
                              />
                            </div>
                            <div className="slider-row">
                              <div className="slider-header">
                                <span>{tr('유형', 'Style')}</span>
                              </div>
                              <div className="grid-3">
                                {(
                                  [
                                    ['solid', tr('실선', 'Solid')],
                                    ['dashed', tr('파선', 'Dashed')],
                                    ['dotted', tr('점선', 'Dotted')],
                                  ] as const
                                ).map(([val, label]) => (
                                  <button
                                    key={val}
                                    type="button"
                                    className={`btn btn-sm ${borderStyle === val ? 'btn-active' : ''}`}
                                    onClick={() => updateBoxStyle({ boxBorderStyle: val }, true)}
                                  >
                                    {label}
                                  </button>
                                ))}
                              </div>
                            </div>
                            <div className="slider-row">
                              <div className="slider-header">
                                <span>{tr('위치', 'Position')}</span>
                              </div>
                              <div className="grid-3">
                                {(
                                  [
                                    ['inside', tr('내부', 'Inside')],
                                    ['center', tr('중앙', 'Center')],
                                    ['outside', tr('외부', 'Outside')],
                                  ] as const
                                ).map(([val, label]) => (
                                  <button
                                    key={val}
                                    type="button"
                                    className={`btn btn-sm ${borderPos === val ? 'btn-active' : ''}`}
                                    onClick={() => updateBoxStyle({ boxBorderPosition: val }, true)}
                                  >
                                    {label}
                                  </button>
                                ))}
                              </div>
                            </div>
                            <div className="slider-row">
                              <div className="slider-header">
                                <span>{tr('투명도', 'Opacity')}</span>
                                <EditableNumberInput
                                  value={Math.round(borderOpacity * 100)}
                                  min={0}
                                  max={100}
                                  style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                                  onCommit={(val) => {
                                    const nextOp = val / 100;
                                    updateBoxStyle({
                                      boxBorderOpacity: nextOp,
                                      boxBorderColor: rgbaToCss({ r: parsedBorder.r, g: parsedBorder.g, b: parsedBorder.b, a: nextOp }),
                                    }, true);
                                  }}
                                />
                              </div>
                              <input
                                type="range"
                                min={0}
                                max={100}
                                value={Math.round(borderOpacity * 100)}
                                onChange={(e) => {
                                  const nextOp = Number(e.target.value) / 100;
                                  updateBoxStyle({
                                    boxBorderOpacity: nextOp,
                                    boxBorderColor: rgbaToCss({ r: parsedBorder.r, g: parsedBorder.g, b: parsedBorder.b, a: nextOp }),
                                  });
                                }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </>
          );
        })()}

        {/* === LAYERS TAB === */}
        {tab === 'layers' && (
          <LayersPanel
            layers={doc.layers}
            selectedIds={selectedIds}
            onSelect={onSelectLayers}
            onUpdate={(id, patch) => onUpdateLayer(id, patch, true)}
            onDuplicate={onDuplicateLayer}
            onDelete={onDeleteLayer}
            onMoveOrder={onMoveLayerOrder}
            onReorder={onReorderLayers}
            onAlign={onAlignLayers}
            onAddLayer={onAddLayer}
            hasBackgroundImage={Boolean(doc.background.image?.src)}
            backgroundImageSrc={doc.background.image?.src ?? null}
            onSelectBackground={() => onChangeTab('bg')}
            onSetAsBackground={onSetAsBackground}
            onRemoveFromBackground={onRemoveFromBackground}
            onDeleteBackground={onDeleteBackground}
            onGroupSelected={onGroupSelected}
            onUngroupSelected={onUngroupSelected}
            onSetClippingMask={onSetClippingMask}
            onReleaseClippingMask={onReleaseClippingMask}
          />
        )}
      </div>
    </aside>
  );
};
