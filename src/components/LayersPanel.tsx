import React, { useEffect, useRef, useState } from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  Group,
  Image as ImageIcon,
  ImageMinus,
  ImagePlus,
  Lock,
  Pencil,
  Plus,
  Shapes,
  Sticker,
  Trash2,
  Type,
  Ungroup,
  Unlock,
} from 'lucide-react';
import type { BlendMode, CanvasLayer } from '../types/editor';
import { EditableNumberInput, EditableTextInput } from './EditableInputs';
import { useI18n } from '../i18n';

interface LayersPanelProps {
  layers: CanvasLayer[];
  selectedIds: string[];
  onSelect: (ids: string[]) => void;
  onUpdate: (id: string, patch: Partial<CanvasLayer>) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onMoveOrder: (id: string, dir: 'up' | 'down') => void;
  onReorder: (fromId: string, toId: string) => void;
  onAlign: (mode: 'left' | 'centerX' | 'right' | 'top' | 'centerY' | 'bottom') => void;
  onAddLayer: (kind: 'image' | 'text' | 'shape' | 'brush') => void;
  hasBackgroundImage?: boolean;
  backgroundImageSrc?: string | null;
  onSelectBackground?: () => void;
  onSetAsBackground?: (id: string) => void;
  onRemoveFromBackground?: () => void;
  onDeleteBackground?: () => void;
  onGroupSelected?: () => void;
  onUngroupSelected?: () => void;
  onSetClippingMask?: () => void;
  onReleaseClippingMask?: () => void;
}

const BLEND_MODES: { value: BlendMode; labelKo: string; labelEn: string }[] = [
  { value: 'source-over', labelKo: '보통 (Normal)', labelEn: 'Normal' },
  { value: 'multiply', labelKo: '곱하기 (Multiply)', labelEn: 'Multiply' },
  { value: 'screen', labelKo: '스크린 (Screen)', labelEn: 'Screen' },
  { value: 'overlay', labelKo: '오버레이 (Overlay)', labelEn: 'Overlay' },
  { value: 'darken', labelKo: '어둡게 (Darken)', labelEn: 'Darken' },
  { value: 'lighten', labelKo: '밝게 (Lighten)', labelEn: 'Lighten' },
  { value: 'soft-light', labelKo: '소프트 라이트', labelEn: 'Soft Light' },
  { value: 'hard-light', labelKo: '하드 라이트', labelEn: 'Hard Light' },
];

export const LayersPanel: React.FC<LayersPanelProps> = ({
  layers,
  selectedIds,
  onSelect,
  onUpdate,
  onDuplicate,
  onDelete,
  onMoveOrder,
  onReorder,
  onAlign,
  onAddLayer,
  hasBackgroundImage = false,
  backgroundImageSrc = null,
  onSelectBackground,
  onSetAsBackground,
  onRemoveFromBackground,
  onDeleteBackground,
  onGroupSelected,
  onUngroupSelected,
  onSetClippingMask,
  onReleaseClippingMask,
}) => {
  const { tr } = useI18n();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ id: string; pos: 'above' | 'below' } | null>(null);
  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number; layerId: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ type: 'layer'; id: string; name: string } | { type: 'background' } | null>(null);
  const ctxMenuRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const dragStateRef = useRef<{ id: string; startY: number; active: boolean } | null>(null);
  const dropTargetRef = useRef<{ id: string; pos: 'above' | 'below' } | null>(null);
  const justDraggedRef = useRef(false);
  const selectedLayer = layers.find((l) => l.id === selectedIds[0]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const ds = dragStateRef.current;
      if (!ds) return;
      if (!ds.active) {
        if (Math.abs(e.clientY - ds.startY) < 4) return;
        ds.active = true;
        setDragId(ds.id);
      }
      // Find hovered layer row and whether pointer is in top or bottom half
      let found: { id: string; pos: 'above' | 'below' } | null = null;
      rowRefs.current.forEach((el, id) => {
        if (id === ds.id) return;
        const rect = el.getBoundingClientRect();
        if (e.clientY >= rect.top - 4 && e.clientY <= rect.bottom + 4) {
          found = { id, pos: e.clientY < rect.top + rect.height / 2 ? 'above' : 'below' };
        }
      });
      dropTargetRef.current = found;
      setDropTarget(found);
    };
    const onUp = () => {
      const ds = dragStateRef.current;
      if (!ds) return;
      dragStateRef.current = null;
      if (ds.active) {
        justDraggedRef.current = true;
        setTimeout(() => {
          justDraggedRef.current = false;
        }, 0);
        const dt = dropTargetRef.current;
        if (dt && dt.id !== ds.id) {
          onReorder(ds.id, dt.id);
        }
      }
      dropTargetRef.current = null;
      setDragId(null);
      setDropTarget(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [onReorder]);

  useEffect(() => {
    if (!ctxMenu) return;
    const onDown = (e: MouseEvent) => {
      if (ctxMenuRef.current && !ctxMenuRef.current.contains(e.target as Node)) {
        setCtxMenu(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCtxMenu(null);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [ctxMenu]);

  // Display top-most layer first; layer number reflects stacking index (1 = bottom-most)
  const indexed = layers.map((layer, index) => ({ layer, num: index + 1 })).reverse();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* Add Layer quick bar */}
      <div className="panel-card" style={{ gap: 6 }}>
        <div className="panel-card-title">
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <Plus size={12} /> {tr('레이어 추가', 'Add Layer')}
          </span>
        </div>
        <div className="grid-4">
          <button type="button" className="btn btn-sm" style={{ padding: '0 4px' }} onClick={() => onAddLayer('image')} title={tr('이미지 레이어 추가', 'Add image layer')}>
            <ImagePlus size={12} /> {tr('이미지', 'Img')}
          </button>
          <button type="button" className="btn btn-sm" style={{ padding: '0 4px' }} onClick={() => onAddLayer('text')} title={tr('글자 레이어 추가', 'Add text layer')}>
            <Type size={12} /> {tr('글자', 'Text')}
          </button>
          <button type="button" className="btn btn-sm" style={{ padding: '0 4px' }} onClick={() => onAddLayer('shape')} title={tr('도형 레이어 추가', 'Add shape layer')}>
            <Shapes size={12} /> {tr('도형', 'Shape')}
          </button>
          <button type="button" className="btn btn-sm" style={{ padding: '0 4px' }} onClick={() => onAddLayer('brush')} title={tr('붓 그리기 모드', 'Brush draw mode')}>
            <Pencil size={12} /> {tr('붓', 'Brush')}
          </button>
        </div>
      </div>

      {/* Blend mode & Opacity for selected layer */}
      {selectedLayer && (
        <div className="panel-card">
          <div className="panel-card-title">
            <span>{tr('선택 레이어 합성', 'Layer Blending')}</span>
            <span style={{ fontWeight: 500 }}>{Math.round(selectedLayer.opacity * 100)}%</span>
          </div>
          <div className="field-row">
            <span className="field-label">{tr('블렌드', 'Blend')}</span>
            <select
              className="select"
              style={{ flex: 1 }}
              value={selectedLayer.blendMode}
              onChange={(e) => onUpdate(selectedLayer.id, { blendMode: e.target.value as BlendMode })}
            >
              {BLEND_MODES.map((m) => (
                <option key={m.value} value={m.value}>
                  {tr(m.labelKo, m.labelEn)}
                </option>
              ))}
            </select>
          </div>
          <div className="slider-row">
            <div className="slider-header">
              <span>{tr('불투명도', 'Opacity')}</span>
              <EditableNumberInput
                value={Math.round(selectedLayer.opacity * 100)}
                min={0}
                max={100}
                style={{ width: 52, padding: '2px 4px', fontSize: 12.5 }}
                onCommit={(val) => onUpdate(selectedLayer.id, { opacity: Math.max(0, Math.min(1, val / 100)) })}
              />
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(selectedLayer.opacity * 100)}
              onChange={(e) => onUpdate(selectedLayer.id, { opacity: Number(e.target.value) / 100 })}
            />
          </div>
          <div style={{ display: 'flex', gap: 3, justifyContent: 'space-between', marginTop: 2 }}>
            <button type="button" className="btn btn-icon btn-sm" title={tr('좌측 정렬', 'Align Left')} onClick={() => onAlign('left')}>
              <AlignStartHorizontal size={13} />
            </button>
            <button type="button" className="btn btn-icon btn-sm" title={tr('가로 중앙 정렬', 'Align Center Horizontally')} onClick={() => onAlign('centerX')}>
              <AlignCenterHorizontal size={13} />
            </button>
            <button type="button" className="btn btn-icon btn-sm" title={tr('우측 정렬', 'Align Right')} onClick={() => onAlign('right')}>
              <AlignEndHorizontal size={13} />
            </button>
            <button type="button" className="btn btn-icon btn-sm" title={tr('상단 정렬', 'Align Top')} onClick={() => onAlign('top')}>
              <AlignStartVertical size={13} />
            </button>
            <button type="button" className="btn btn-icon btn-sm" title={tr('세로 중앙 정렬', 'Align Center Vertically')} onClick={() => onAlign('centerY')}>
              <AlignCenterVertical size={13} />
            </button>
            <button type="button" className="btn btn-icon btn-sm" title={tr('하단 정렬', 'Align Bottom')} onClick={() => onAlign('bottom')}>
              <AlignEndVertical size={13} />
            </button>
          </div>
        </div>
      )}

      {/* Layer Stack */}
      <div className="panel-card" style={{ gap: 6 }}>
        <div className="panel-card-title">
          <span>{tr('레이어 목록', 'Layers')} ({layers.length})</span>
          {selectedLayer && (
            <div style={{ display: 'flex', gap: 2 }}>
              <button type="button" className="btn btn-icon btn-sm" style={{ width: 22, height: 22 }} title={tr('위로 (앞으로)', 'Move Up (Forward)')} onClick={() => onMoveOrder(selectedLayer.id, 'up')}>
                <ArrowUp size={12} />
              </button>
              <button type="button" className="btn btn-icon btn-sm" style={{ width: 22, height: 22 }} title={tr('아래로 (뒤로)', 'Move Down (Backward)')} onClick={() => onMoveOrder(selectedLayer.id, 'down')}>
                <ArrowDown size={12} />
              </button>
              <button type="button" className="btn btn-icon btn-sm" style={{ width: 22, height: 22 }} title={tr('복제', 'Duplicate')} onClick={() => onDuplicate(selectedLayer.id)}>
                <Copy size={12} />
              </button>
              <button
                type="button"
                className="btn btn-icon btn-sm"
                style={{ width: 22, height: 22, color: 'var(--accent-text)' }}
                title={tr('선택 레이어 삭제', 'Delete selected layer')}
                onClick={() => setConfirmDelete({ type: 'layer', id: selectedLayer.id, name: selectedLayer.name })}
              >
                <Trash2 size={12} />
              </button>
            </div>
          )}
        </div>

        {indexed.length === 0 && !hasBackgroundImage ? (
          <div style={{ padding: 14, textAlign: 'center', color: 'var(--text-muted)', fontSize: 12.5 }}>
            {tr('레이어가 없습니다. 위 버튼으로 레이어를 추가하세요.', 'No layers yet. Use the buttons above to add one.')}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {indexed.map(({ layer, num }) => {
              const selected = selectedIds.includes(layer.id);
              const isDragging = dragId === layer.id;
              const isDropAbove = dropTarget?.id === layer.id && dropTarget.pos === 'above';
              const isDropBelow = dropTarget?.id === layer.id && dropTarget.pos === 'below';
              return (
                <div
                  key={layer.id}
                  ref={(el) => {
                    if (el) rowRefs.current.set(layer.id, el);
                    else rowRefs.current.delete(layer.id);
                  }}
                  onPointerDown={(e) => {
                    if (e.button !== 0 || editingId === layer.id) return;
                    const target = e.target as HTMLElement;
                    if (target.closest('button') || target.closest('input')) return;
                    dragStateRef.current = { id: layer.id, startY: e.clientY, active: false };
                  }}
                  className={`layer-item ${selected ? 'selected' : ''}`}
                  style={{
                    gap: 5,
                    padding: '5px 6px',
                    position: 'relative',
                    opacity: isDragging ? 0.45 : 1,
                    cursor: dragId ? 'grabbing' : 'grab',
                    boxShadow: isDropAbove
                      ? 'inset 0 2px 0 0 var(--accent)'
                      : isDropBelow
                        ? 'inset 0 -2px 0 0 var(--accent)'
                        : undefined,
                    touchAction: 'none',
                  }}
                  onClick={(e) => {
                    if (justDraggedRef.current) return;
                    const groupMembers = layer.groupId
                      ? [layer.id, ...layers.filter((l) => l.groupId === layer.groupId && l.id !== layer.id).map((l) => l.id)]
                      : [layer.id];
                    if (e.shiftKey || e.metaKey || e.ctrlKey) {
                      if (selected) onSelect(selectedIds.filter((x) => !groupMembers.includes(x)));
                      else onSelect(Array.from(new Set([...selectedIds, ...groupMembers])));
                    } else {
                      onSelect(groupMembers);
                    }
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    if (!selected) {
                      const groupMembers = layer.groupId
                        ? [layer.id, ...layers.filter((l) => l.groupId === layer.groupId && l.id !== layer.id).map((l) => l.id)]
                        : [layer.id];
                      onSelect(groupMembers);
                    }
                    setCtxMenu({
                      x: Math.min(e.clientX, window.innerWidth - 190),
                      y: Math.min(e.clientY, window.innerHeight - 200),
                      layerId: layer.id,
                    });
                  }}
                >
                  {/* Layer Number */}
                  <span
                    style={{
                      minWidth: 20,
                      fontSize: 12.5,
                      fontFamily: 'var(--font-mono)',
                      fontWeight: 700,
                      color: selected ? 'var(--accent-text)' : 'var(--text-muted)',
                      textAlign: 'center',
                    }}
                    title={tr(`레이어 번호 ${num}`, `Layer #${num}`)}
                  >
                    {num}
                  </span>

                  <div className="layer-thumb" style={{ width: 28, height: 20 }}>
                    {layer.type === 'image' ? (
                      <img src={layer.props.src} alt="" />
                    ) : layer.type === 'clipart' ? (
                      <img src={layer.props.src} alt="" style={{ objectFit: 'contain', padding: 2 }} />
                    ) : layer.type === 'text' ? (
                      <Type size={12} />
                    ) : layer.type === 'shape' ? (
                      <Shapes size={12} />
                    ) : (
                      <ImageIcon size={12} />
                    )}
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }} onDoubleClick={() => setEditingId(layer.id)}>
                    {editingId === layer.id ? (
                      <EditableTextInput
                        autoFocus
                        value={layer.name}
                        style={{ width: '100%', padding: '2px 4px' }}
                        onCommit={(val) => {
                          onUpdate(layer.id, { name: val });
                          setEditingId(null);
                        }}
                        onCancel={() => setEditingId(null)}
                      />
                    ) : (
                      <div
                        style={{
                          fontSize: 12.5,
                          fontWeight: selected ? 600 : 400,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          opacity: layer.visible ? 1 : 0.45,
                          paddingLeft: layer.clipMaskId ? 8 : 0,
                        }}
                      >
                        {layer.clipMaskId ? '↳ ' : ''}{layer.name}
                        {layer.isClipMaskBase && (
                          <span
                            style={{
                              marginLeft: 5,
                              fontSize: 10.5,
                              padding: '0 4px',
                              borderRadius: 3,
                              background: 'var(--accent-soft)',
                              color: 'var(--accent-text)',
                            }}
                          >
                            {tr('마스크', 'Mask')}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    className="btn btn-icon btn-sm"
                    style={{ width: 20, height: 20, border: 'none', background: 'transparent' }}
                    title={tr('이름 변경', 'Rename')}
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingId(layer.id);
                    }}
                  >
                    <Pencil size={11} opacity={0.7} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-icon btn-sm"
                    style={{ width: 20, height: 20, border: 'none', background: 'transparent' }}
                    title={layer.locked ? tr('잠금 해제', 'Unlock') : tr('잠그기', 'Lock')}
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdate(layer.id, { locked: !layer.locked });
                    }}
                  >
                    {layer.locked ? <Lock size={11} color="var(--warn)" /> : <Unlock size={11} opacity={0.5} />}
                  </button>
                  <button
                    type="button"
                    className="btn btn-icon btn-sm"
                    style={{ width: 20, height: 20, border: 'none', background: 'transparent' }}
                    title={layer.visible ? tr('숨기기', 'Hide') : tr('보이기', 'Show')}
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdate(layer.id, { visible: !layer.visible });
                    }}
                  >
                    {layer.visible ? <Eye size={12} /> : <EyeOff size={12} opacity={0.45} />}
                  </button>
                  <button
                    type="button"
                    className="btn btn-icon btn-sm"
                    style={{ width: 20, height: 20, border: 'none', background: 'transparent', color: 'var(--accent-text)' }}
                    title={tr('레이어 삭제', 'Delete layer')}
                    onClick={(e) => {
                      e.stopPropagation();
                      setConfirmDelete({ type: 'layer', id: layer.id, name: layer.name });
                    }}
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              );
            })}
            {hasBackgroundImage && (
              <div
                className="layer-item"
                style={{ gap: 5, padding: '5px 6px', cursor: 'pointer', borderStyle: 'dashed' }}
                onClick={() => {
                  onSelect([]);
                  onSelectBackground?.();
                }}
              >
                <span
                  style={{
                    minWidth: 20,
                    fontSize: 12.5,
                    fontFamily: 'var(--font-mono)',
                    fontWeight: 700,
                    color: 'var(--text-muted)',
                    textAlign: 'center',
                  }}
                  title={tr('배경 레이어 (0)', 'Background Layer (0)')}
                >
                  0
                </span>
                <div className="layer-thumb" style={{ width: 28, height: 20 }}>
                  {backgroundImageSrc ? (
                    <img src={backgroundImageSrc} alt="" />
                  ) : (
                    <ImageIcon size={12} />
                  )}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 12.5,
                      fontWeight: 600,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    {tr('배경 레이어', 'Background Layer')}
                  </div>
                </div>
                {onRemoveFromBackground && (
                  <button
                    type="button"
                    className="btn btn-icon btn-sm"
                    style={{ width: 20, height: 20, border: 'none', background: 'transparent' }}
                    title={tr('배경에서 빼기', 'Detach from Background')}
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveFromBackground();
                    }}
                  >
                    <ImageMinus size={11} opacity={0.8} />
                  </button>
                )}
                {onDeleteBackground && (
                  <button
                    type="button"
                    className="btn btn-icon btn-sm"
                    style={{ width: 20, height: 20, border: 'none', background: 'transparent', color: 'var(--accent-text)' }}
                    title={tr('배경 삭제', 'Delete Background')}
                    onClick={(e) => {
                      e.stopPropagation();
                      setConfirmDelete({ type: 'background' });
                    }}
                  >
                    <Trash2 size={11} />
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {ctxMenu && (() => {
        const target = layers.find((l) => l.id === ctxMenu.layerId);
        if (!target) return null;
        const showSetBg = target.type === 'image' && Boolean(onSetAsBackground);
        const showRemoveBg = hasBackgroundImage && Boolean(onRemoveFromBackground);
        const canGroup = selectedIds.length >= 2 && Boolean(onGroupSelected);
        const canUngroup =
          Boolean(onUngroupSelected) &&
          layers.some((l) => selectedIds.includes(l.id) && Boolean(l.groupId));
        const canSetClipMask = selectedIds.length >= 2 && Boolean(onSetClippingMask);
        const canReleaseClipMask =
          Boolean(onReleaseClippingMask) &&
          layers.some((l) => selectedIds.includes(l.id) && (Boolean(l.clipMaskId) || Boolean(l.isClipMaskBase)));
        return (
          <div
            ref={ctxMenuRef}
            className="context-menu"
            style={{ left: ctxMenu.x, top: ctxMenu.y }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            {(canGroup || canUngroup || canSetClipMask || canReleaseClipMask) && (
              <>
                {canGroup && (
                  <button
                    type="button"
                    className="context-menu-item"
                    onClick={() => {
                      onGroupSelected?.();
                      setCtxMenu(null);
                    }}
                  >
                    <Group size={13} /> {tr('그룹으로 묶기 (⌘G)', 'Group (⌘G)')}
                  </button>
                )}
                {canUngroup && (
                  <button
                    type="button"
                    className="context-menu-item"
                    onClick={() => {
                      onUngroupSelected?.();
                      setCtxMenu(null);
                    }}
                  >
                    <Ungroup size={13} /> {tr('그룹 해제', 'Ungroup')}
                  </button>
                )}
                {canSetClipMask && (
                  <button
                    type="button"
                    className="context-menu-item"
                    onClick={() => {
                      onSetClippingMask?.();
                      setCtxMenu(null);
                    }}
                  >
                    <ImageIcon size={13} /> {tr('클리핑 마스크 설정', 'Set Clipping Mask')}
                  </button>
                )}
                {canReleaseClipMask && (
                  <button
                    type="button"
                    className="context-menu-item"
                    onClick={() => {
                      onReleaseClippingMask?.();
                      setCtxMenu(null);
                    }}
                  >
                    <ImageIcon size={13} /> {tr('클리핑 마스크 해제', 'Release Clipping Mask')}
                  </button>
                )}
                <div className="context-menu-divider" />
              </>
            )}
            {showSetBg && onSetAsBackground && (
              <button
                type="button"
                className="context-menu-item"
                onClick={() => {
                  onSetAsBackground(target.id);
                  setCtxMenu(null);
                }}
              >
                <ImagePlus size={13} /> {tr('배경으로 넣기', 'Set as Background')}
              </button>
            )}
            {showRemoveBg && onRemoveFromBackground && (
              <button
                type="button"
                className="context-menu-item"
                onClick={() => {
                  onRemoveFromBackground();
                  setCtxMenu(null);
                }}
              >
                <ImageMinus size={13} /> {tr('배경에서 빼기', 'Detach from Background')}
              </button>
            )}
            {(showSetBg || showRemoveBg) && <div className="context-menu-divider" />}
            <button
              type="button"
              className="context-menu-item"
              onClick={() => {
                onDuplicate(target.id);
                setCtxMenu(null);
              }}
            >
              <Copy size={13} /> {tr('복제', 'Duplicate')}
            </button>
            <button
              type="button"
              className="context-menu-item danger"
              onClick={() => {
                setConfirmDelete({ type: 'layer', id: target.id, name: target.name });
                setCtxMenu(null);
              }}
            >
              <Trash2 size={13} /> {tr('삭제', 'Delete')}
            </button>
          </div>
        );
      })()}

      {confirmDelete && (
        <div
          className="modal-backdrop"
          style={{ zIndex: 1200 }}
          onMouseDown={() => setConfirmDelete(null)}
        >
          <div
            className="modal-card"
            style={{ width: 380 }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <span>{tr('레이어 삭제 확인', 'Confirm Delete')}</span>
            </div>
            <div className="modal-body" style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--text-primary)' }}>
              {confirmDelete.type === 'background'
                ? tr(
                    '배경 레이어(0)의 이미지를 삭제하시겠습니까?',
                    'Are you sure you want to delete the Background Layer (0)?'
                  )
                : tr(
                    `"${confirmDelete.name}" 레이어를 삭제하시겠습니까?`,
                    `Are you sure you want to delete the "${confirmDelete.name}" layer?`
                  )}
            </div>
            <div className="modal-footer">
              <button type="button" className="btn" onClick={() => setConfirmDelete(null)}>
                {tr('취소', 'Cancel')}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  if (confirmDelete.type === 'background') {
                    onDeleteBackground?.();
                  } else {
                    onDelete(confirmDelete.id);
                  }
                  setConfirmDelete(null);
                }}
              >
                {tr('삭제', 'Delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
