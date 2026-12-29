import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, RotateCcw, RotateCw, Trash2, Upload, X } from 'lucide-react';
import {
  defaultShapeImageAdjustments,
  type CanvasLayer,
  type ShapeImageAdjustments,
  type ShapeImageFill,
} from '../types/editor';
import { isTauri, pickImagePaths, readFileAsDataUrl } from '../services/tauriBridge';
import { clamp } from '../utils/color';
import {
  hasShapeImageAdjustments,
  PHOTO_COLOR_PRESETS,
  processShapeImageToCanvas,
} from '../utils/shapeImageAdjust';
import { EditableNumberInput } from './EditableInputs';
import { getPhotoPresetName, useI18n } from '../i18n';

interface ShapeImageMaskModalProps {
  layer: CanvasLayer & { type: 'shape' };
  onApply: (imageFill: ShapeImageFill | null) => void;
  onClose: () => void;
}

export const ShapeImageMaskModal: React.FC<ShapeImageMaskModalProps> = ({
  layer,
  onApply,
  onClose,
}) => {
  const { lang, tr } = useI18n();
  const initial = layer.props.imageFill ?? null;
  const [fill, setFill] = useState<ShapeImageFill | null>(
    initial
      ? {
          ...initial,
          rotation: initial.rotation ?? 0,
          adjustments: initial.adjustments
            ? { ...initial.adjustments }
            : defaultShapeImageAdjustments(),
        }
      : null
  );
  const [previewSrc, setPreviewSrc] = useState<string | null>(initial?.src ?? null);
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{ clientX: number; clientY: number; offsetX: number; offsetY: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const loadedImgRef = useRef<HTMLImageElement | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState({ w: 560, h: 460 });

  useEffect(() => {
    const update = () => {
      if (stageRef.current) {
        setStageSize({ w: stageRef.current.clientWidth, h: stageRef.current.clientHeight });
      }
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  // Re-render downsampled adjusted preview image whenever source or tone adjustments change
  useEffect(() => {
    if (!fill?.src) {
      setPreviewSrc(null);
      loadedImgRef.current = null;
      return;
    }
    const runAdjust = (img: HTMLImageElement) => {
      if (!hasShapeImageAdjustments(fill.adjustments)) {
        setPreviewSrc(fill.src);
        return;
      }
      const processed = processShapeImageToCanvas(img, fill.adjustments, 960);
      setPreviewSrc(processed.toDataURL('image/jpeg', 0.92));
    };

    if (loadedImgRef.current && loadedImgRef.current.src === fill.src && loadedImgRef.current.complete) {
      runAdjust(loadedImgRef.current);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      loadedImgRef.current = img;
      runAdjust(img);
    };
    img.src = fill.src;
  }, [fill?.src, fill?.adjustments]);

  const maxMaskW = Math.max(120, stageSize.w - 130);
  const maxMaskH = Math.max(120, stageSize.h - 100);
  const displayRatio = Math.min(maxMaskW / Math.max(1, layer.width), maxMaskH / Math.max(1, layer.height));
  const maskW = layer.width * displayRatio;
  const maskH = layer.height * displayRatio;
  const borderRadius =
    layer.props.kind === 'ellipse'
      ? '50%'
      : `${Math.min(layer.props.cornerRadius * displayRatio, Math.min(maskW, maskH) / 2)}px`;

  const loadDataUrl = (src: string) => {
    const img = new Image();
    img.onload = () => {
      loadedImgRef.current = img;
      setFill({
        src,
        naturalWidth: img.naturalWidth || 800,
        naturalHeight: img.naturalHeight || 600,
        scale: 1,
        offsetX: 0,
        offsetY: 0,
        rotation: 0,
        adjustments: defaultShapeImageAdjustments(),
      });
      setPreviewSrc(src);
    };
    img.src = src;
  };

  const handleChooseImage = async () => {
    if (!isTauri()) {
      fileInputRef.current?.click();
      return;
    }
    const paths = await pickImagePaths();
    if (paths.length === 0) return;
    const dataUrl = await readFileAsDataUrl(paths[0]);
    loadDataUrl(dataUrl);
  };

  const handleFileChange = (files: FileList | null) => {
    const file = files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') loadDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const adj: ShapeImageAdjustments = fill?.adjustments ?? defaultShapeImageAdjustments();
  const updateAdj = (patch: Partial<ShapeImageAdjustments>) => {
    setFill((prev) =>
      prev
        ? {
            ...prev,
            adjustments: { ...(prev.adjustments ?? defaultShapeImageAdjustments()), ...patch },
          }
        : prev
    );
  };

  const applyPreset = (presetId: string) => {
    const preset = PHOTO_COLOR_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setFill((prev) =>
      prev
        ? {
            ...prev,
            adjustments: {
              ...defaultShapeImageAdjustments(),
              ...preset.values,
              presetId,
            },
          }
        : prev
    );
  };

  const getPhotoBox = (f: ShapeImageFill) => {
    const coverScale = Math.max(maskW / Math.max(1, f.naturalWidth), maskH / Math.max(1, f.naturalHeight));
    const w = f.naturalWidth * coverScale * f.scale;
    const h = f.naturalHeight * coverScale * f.scale;
    const left = maskW / 2 - w / 2 + f.offsetX * maskW;
    const top = maskH / 2 - h / 2 + f.offsetY * maskH;
    return { w, h, left, top };
  };

  const handlePointerDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!fill) return;
    e.preventDefault();
    setDragging(true);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      offsetX: fill.offsetX,
      offsetY: fill.offsetY,
    };
  };

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: MouseEvent) => {
      const start = dragStartRef.current;
      if (!start) return;
      const dx = e.clientX - start.clientX;
      const dy = e.clientY - start.clientY;
      setFill((prev) =>
        prev
          ? {
              ...prev,
              offsetX: start.offsetX + dx / Math.max(1, maskW),
              offsetY: start.offsetY + dy / Math.max(1, maskH),
            }
          : prev
      );
    };
    const onUp = () => {
      setDragging(false);
      dragStartRef.current = null;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [dragging, maskW, maskH]);

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!fill) return;
    const factor = e.deltaY < 0 ? 1.06 : 1 / 1.06;
    setFill((prev) => (prev ? { ...prev, scale: clamp(prev.scale * factor, 0.2, 4) } : prev));
  };

  const photoBox = fill ? getPhotoBox(fill) : null;
  const activeSrc = previewSrc ?? fill?.src ?? '';
  const photoRot = fill?.rotation ?? 0;

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          handleFileChange(e.target.files);
          e.target.value = '';
        }}
      />

      <div className="modal-card" style={{ width: 920, height: 670 }} onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ImagePlus size={16} />
            <span>{tr('도형 안에 사진 넣기 (마스크 편집)', 'Shape Photo Mask Editor')} — {layer.name}</span>
          </div>
          <button type="button" className="btn btn-icon btn-sm" onClick={onClose} title={tr('닫기', 'Close')}>
            <X size={15} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'grid', gridTemplateColumns: '1fr 292px', gap: 14, overflow: 'hidden' }}>
          {/* Interactive Mask Preview Stage */}
          <div
            ref={stageRef}
            className="checker-bg"
            onWheel={handleWheel}
            onMouseDown={handlePointerDown}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFileChange(e.dataTransfer.files);
            }}
            style={{
              position: 'relative',
              borderRadius: 8,
              border: '1px solid var(--border-strong)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
              backgroundColor: '#18181d',
              cursor: fill ? (dragging ? 'grabbing' : 'grab') : 'default',
            }}
          >
            {!fill ? (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 12,
                  color: '#d4d4dc',
                  textAlign: 'center',
                  padding: '28px 34px',
                  borderRadius: 12,
                  background: 'rgba(18, 18, 22, 0.72)',
                  border: '1px solid rgba(255, 255, 255, 0.14)',
                }}
              >
                <Upload size={32} color="#f4f4f6" opacity={0.9} />
                <div style={{ fontSize: 15, fontWeight: 700, color: '#ffffff' }}>
                  {tr('도형 안에 넣을 사진을 불러오세요', 'Load a photo for this shape mask')}
                </div>
                <div style={{ fontSize: 13, color: '#e4e4ec' }}>
                  {tr('아래 버튼을 클릭하거나 이미지 파일을 이 영역에 끌어다 놓으세요.', 'Click the button below or drag & drop an image file here.')}
                </div>
                <button type="button" className="btn btn-primary" style={{ marginTop: 2 }} onClick={handleChooseImage}>
                  <ImagePlus size={14} /> {tr('사진 불러오기', 'Choose Photo')}
                </button>
              </div>
            ) : (
              <div style={{ position: 'relative', width: maskW, height: maskH }}>
                {/* Dimmed full photo outside mask */}
                {photoBox && (
                  <img
                    src={activeSrc}
                    alt=""
                    draggable={false}
                    style={{
                      position: 'absolute',
                      left: photoBox.left,
                      top: photoBox.top,
                      width: photoBox.w,
                      height: photoBox.h,
                      transform: photoRot !== 0 ? `rotate(${photoRot}deg)` : undefined,
                      transformOrigin: 'center center',
                      opacity: 0.28,
                      pointerEvents: 'none',
                      userSelect: 'none',
                      maxWidth: 'none',
                      maxHeight: 'none',
                    }}
                  />
                )}

                {/* Masked photo clipped to exact shape geometry */}
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    borderRadius,
                    overflow: 'hidden',
                    background: layer.props.fillEnabled ? layer.props.fillColor : 'transparent',
                    boxShadow: '0 0 0 2px var(--accent), 0 12px 32px rgba(0,0,0,0.45)',
                    pointerEvents: 'none',
                  }}
                >
                  {photoBox && (
                    <img
                      src={activeSrc}
                      alt=""
                      draggable={false}
                      style={{
                        position: 'absolute',
                        left: photoBox.left,
                        top: photoBox.top,
                        width: photoBox.w,
                        height: photoBox.h,
                        transform: photoRot !== 0 ? `rotate(${photoRot}deg)` : undefined,
                        transformOrigin: 'center center',
                        userSelect: 'none',
                        maxWidth: 'none',
                        maxHeight: 'none',
                      }}
                    />
                  )}
                </div>

                {/* Live stroke preview frame */}
                {layer.props.strokeWidth > 0 && (
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      borderRadius,
                      border: `${Math.max(1, layer.props.strokeWidth * displayRatio)}px ${layer.props.dashed ? 'dashed' : 'solid'} ${layer.props.strokeColor}`,
                      pointerEvents: 'none',
                    }}
                  />
                )}
              </div>
            )}
          </div>

          {/* Right Controls */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, overflowY: 'auto', paddingRight: 2 }}>
            <div className="panel-card">
              <div className="panel-card-title">{tr('사진 파일', 'Photo File')}</div>
              <button type="button" className="btn btn-primary" onClick={handleChooseImage}>
                <ImagePlus size={13} /> {fill ? tr('다른 사진으로 변경', 'Replace Photo') : tr('사진 불러오기', 'Choose Photo')}
              </button>
              {fill && (
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ color: 'var(--accent-text)' }}
                  onClick={() => setFill(null)}
                >
                  <Trash2 size={12} /> {tr('마스크 사진 제거', 'Remove Mask Photo')}
                </button>
              )}
            </div>

            {fill && (
              <>
                {/* Size, Position & Rotation */}
                <div className="panel-card">
                  <div className="panel-card-title">
                    <span>{tr('크기 · 위치 · 회전', 'Scale · Position · Rotation')}</span>
                    <button
                      type="button"
                      className="btn btn-icon btn-sm"
                      style={{ width: 22, height: 22 }}
                      title={tr('크기·위치·회전 초기화', 'Reset transform')}
                      onClick={() => setFill({ ...fill, scale: 1, offsetX: 0, offsetY: 0, rotation: 0 })}
                    >
                      <RotateCcw size={11} />
                    </button>
                  </div>

                  <div className="slider-row">
                    <div className="slider-header">
                      <span>{tr('크기 (배율 %)', 'Scale (%)')}</span>
                      <EditableNumberInput
                        value={Math.round(fill.scale * 100)}
                        min={20}
                        max={400}
                        style={{ width: 54, padding: '2px 5px', fontSize: 12.5 }}
                        onCommit={(val) => setFill({ ...fill, scale: val / 100 })}
                      />
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={400}
                      value={Math.round(fill.scale * 100)}
                      onChange={(e) => setFill({ ...fill, scale: Number(e.target.value) / 100 })}
                    />
                  </div>

                  <div className="grid-2">
                    <div className="slider-row">
                      <div className="slider-header">
                        <span>{tr('위치 X', 'Offset X')}</span>
                        <EditableNumberInput
                          value={Math.round(fill.offsetX * 100)}
                          min={-150}
                          max={150}
                          style={{ width: 46, padding: '2px 4px', fontSize: 12.5 }}
                          onCommit={(val) => setFill({ ...fill, offsetX: val / 100 })}
                        />
                      </div>
                      <input
                        type="range"
                        min={-100}
                        max={100}
                        value={clamp(Math.round(fill.offsetX * 100), -100, 100)}
                        onChange={(e) => setFill({ ...fill, offsetX: Number(e.target.value) / 100 })}
                      />
                    </div>
                    <div className="slider-row">
                      <div className="slider-header">
                        <span>{tr('위치 Y', 'Offset Y')}</span>
                        <EditableNumberInput
                          value={Math.round(fill.offsetY * 100)}
                          min={-150}
                          max={150}
                          style={{ width: 46, padding: '2px 4px', fontSize: 12.5 }}
                          onCommit={(val) => setFill({ ...fill, offsetY: val / 100 })}
                        />
                      </div>
                      <input
                        type="range"
                        min={-100}
                        max={100}
                        value={clamp(Math.round(fill.offsetY * 100), -100, 100)}
                        onChange={(e) => setFill({ ...fill, offsetY: Number(e.target.value) / 100 })}
                      />
                    </div>
                  </div>

                  <div className="slider-row">
                    <div className="slider-header">
                      <span>{tr('회전 (°)', 'Rotation (°)')}</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <button
                          type="button"
                          className="btn btn-icon btn-sm"
                          style={{ width: 22, height: 22 }}
                          title={tr('-90° 회전', 'Rotate -90°')}
                          onClick={() =>
                            setFill({ ...fill, rotation: ((((fill.rotation ?? 0) - 90 + 180) % 360) + 360) % 360 - 180 })
                          }
                        >
                          <RotateCcw size={11} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-icon btn-sm"
                          style={{ width: 22, height: 22 }}
                          title={tr('+90° 회전', 'Rotate +90°')}
                          onClick={() =>
                            setFill({ ...fill, rotation: ((((fill.rotation ?? 0) + 90 + 180) % 360) + 360) % 360 - 180 })
                          }
                        >
                          <RotateCw size={11} />
                        </button>
                        <EditableNumberInput
                          value={Math.round(photoRot)}
                          min={-180}
                          max={180}
                          style={{ width: 48, padding: '2px 4px', fontSize: 12.5 }}
                          onCommit={(val) => setFill({ ...fill, rotation: val })}
                        />
                      </div>
                    </div>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      value={photoRot}
                      onChange={(e) => setFill({ ...fill, rotation: Number(e.target.value) })}
                    />
                  </div>
                </div>

                {/* Color / B&W toggle */}
                <div className="panel-card">
                  <div className="panel-card-title">{tr('칼라 / 흑백', 'Color / B&W')}</div>
                  <div className="grid-2">
                    <button
                      type="button"
                      className={`btn btn-sm ${adj.colorMode === 'color' ? 'btn-active' : ''}`}
                      onClick={() => updateAdj({ colorMode: 'color' })}
                    >
                      {tr('칼라', 'Color')}
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${adj.colorMode === 'bw' ? 'btn-active' : ''}`}
                      onClick={() => updateAdj({ colorMode: 'bw' })}
                    >
                      {tr('흑백', 'B&W')}
                    </button>
                  </div>
                </div>

                {/* Photo Color Tone Presets */}
                <div className="panel-card">
                  <div className="panel-card-title">{tr('사진 색감 프리셋', 'Photo Tone Presets')}</div>
                  <div className="grid-3" style={{ gap: 5 }}>
                    {PHOTO_COLOR_PRESETS.map((preset) => {
                      const active = adj.presetId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => applyPreset(preset.id)}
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
                <div className="panel-card">
                  <div className="panel-card-title">
                    <span>{tr('레벨 조정', 'Tone & Levels')}</span>
                    <button
                      type="button"
                      className="btn btn-icon btn-sm"
                      style={{ width: 22, height: 22 }}
                      title={tr('보정 값 초기화', 'Reset adjustments')}
                      onClick={() => updateAdj(defaultShapeImageAdjustments())}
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
                          value={adj[key]}
                          min={min}
                          max={max}
                          style={{ width: 48, padding: '2px 4px', fontSize: 12.5 }}
                          onCommit={(val) => updateAdj({ [key]: val })}
                        />
                      </div>
                      <input
                        type="range"
                        min={min}
                        max={max}
                        value={adj[key]}
                        onChange={(e) => updateAdj({ [key]: Number(e.target.value) })}
                      />
                    </div>
                  ))}
                </div>

                <div style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.45 }}>
                  • {tr('사진 위를 드래그해 위치 이동 · 마우스 휠로 확대/축소', 'Drag photo to pan · Mouse wheel to zoom')}
                </div>
              </>
            )}
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            {tr('취소', 'Cancel')}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              onApply(fill);
              onClose();
            }}
          >
            {tr('완료 (도형에 적용)', 'Done (Apply to Shape)')}
          </button>
        </div>
      </div>
    </div>
  );
};
