import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BoxSelect,
  Check,
  Circle,
  CircleDashed,
  Crop,
  FolderOpen,
  FolderPlus,
  Hand,
  History,
  Image as ImageIcon,
  ImagePlus,
  Lasso,
  Minus,
  MousePointer2,
  Paintbrush,
  PenTool,
  Pentagon,
  RefreshCw,
  Settings,
  Shapes,
  Sparkles,
  Spline,
  Square,
  Star,
  Sticker,
  Trash2,
  Triangle,
  Type,
  Waypoints,
  X,
} from 'lucide-react';
import type { AiImageAspect, AiImageSettings, ToolMode } from '../types/editor';
import { AI_ASPECT_META, AI_IMAGE_PROVIDERS, DEFAULT_AI_IMAGE_SETTINGS, addLibraryImage, generateAiImage, getSupportedAiAspects } from '../services/tauriBridge';
import { isPenTool } from '../utils/penPath';
import { useI18n } from '../i18n';

interface LeftToolRailProps {
  activeTool: ToolMode;
  onSelectTool: (tool: ToolMode) => void;
  onInsertImage: () => void;
  onOpenImageLibrary?: () => void;
  onOpenClipart: () => void;
  aiImageSettings?: AiImageSettings;
  onInsertGeneratedImage?: (dataUrl: string, prompt: string, usedPrompt?: string | null) => void;
  onOpenAiSettings?: () => void;
  onNotify?: (message: string) => void;
}

interface AiPromptHistoryItem {
  id: string;
  text: string;
  createdAt: number;
  aspectRatio?: AiImageAspect;
}

const AI_PROMPT_HISTORY_KEY = 'artmaru.aiPromptHistory.v1';
const AI_PROMPT_HISTORY_LIMIT = 50;

function loadAiPromptHistory(): AiPromptHistoryItem[] {
  try {
    const raw = window.localStorage.getItem(AI_PROMPT_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((it): it is AiPromptHistoryItem => Boolean(it && typeof it.id === 'string' && typeof it.text === 'string' && it.text.trim()))
      .slice(0, AI_PROMPT_HISTORY_LIMIT);
  } catch {
    return [];
  }
}

function saveAiPromptHistory(items: AiPromptHistoryItem[]) {
  try {
    window.localStorage.setItem(AI_PROMPT_HISTORY_KEY, JSON.stringify(items.slice(0, AI_PROMPT_HISTORY_LIMIT)));
  } catch {
    // ignore storage quota errors
  }
}

type LassoVariant = 'lasso' | 'polygonalLasso';
type MarqueeVariant = 'marqueeRect' | 'marqueeEllipse';
type PenVariant = 'pen' | 'penAddAnchor' | 'penDeleteAnchor' | 'penConvertPoint';
type ShapeVariant = 'arrow' | 'rectangle' | 'ellipse' | 'triangle' | 'star' | 'line' | 'polyline' | 'curvedArrow';

const SHAPE_OPTIONS: {
  id: ShapeVariant;
  labelKo: string;
  labelEn: string;
  shortKo: string;
  shortEn: string;
  icon: React.ReactNode;
  titleKo: string;
  titleEn: string;
}[] = [
  { id: 'rectangle', labelKo: '사각형', labelEn: 'Rectangle', shortKo: '사각', shortEn: 'Rect', icon: <Square size={18} />, titleKo: '사각형 그리기', titleEn: 'Draw Rectangle' },
  { id: 'ellipse', labelKo: '원 / 타원', labelEn: 'Ellipse', shortKo: '원', shortEn: 'Oval', icon: <Circle size={18} />, titleKo: '원/타원 그리기', titleEn: 'Draw Ellipse' },
  { id: 'triangle', labelKo: '삼각형 / 다각형', labelEn: 'Triangle / Polygon', shortKo: '삼각', shortEn: 'Poly', icon: <Triangle size={18} />, titleKo: '삼각형 그리기 (속성에서 꼭지점·라운드·중심점 조절)', titleEn: 'Draw Triangle / Polygon (Adjust sides, radius & center)' },
  { id: 'star', labelKo: '별', labelEn: 'Star', shortKo: '별', shortEn: 'Star', icon: <Star size={18} />, titleKo: '별 그리기 (속성에서 꼭지점·라운드·중심점 조절)', titleEn: 'Draw Star (Adjust points, radius & center)' },
  { id: 'arrow', labelKo: '화살표', labelEn: 'Arrow', shortKo: '화살표', shortEn: 'Arrow', icon: <ArrowUpRight size={19} />, titleKo: '화살표 그리기', titleEn: 'Draw Arrow' },
  { id: 'curvedArrow', labelKo: '곡선 화살표', labelEn: 'Curved Arrow', shortKo: '곡선', shortEn: 'Curve', icon: <Spline size={18} />, titleKo: '자유 곡선 화살표 그리기', titleEn: 'Draw Curved Arrow' },
  { id: 'line', labelKo: '선', labelEn: 'Line', shortKo: '선', shortEn: 'Line', icon: <Minus size={19} />, titleKo: '직선 그리기', titleEn: 'Draw Line' },
  { id: 'polyline', labelKo: '꺾은선', labelEn: 'Polyline', shortKo: '꺾은선', shortEn: 'PolyL', icon: <Waypoints size={18} />, titleKo: '꺾은선 그리기 (더블클릭/Enter 종료)', titleEn: 'Draw Polyline (Double-click / Enter to finish)' },
];

const PEN_OPTIONS: {
  id: PenVariant;
  labelKo: string;
  labelEn: string;
  shortKo: string;
  shortEn: string;
  badge?: string;
  shortcut?: string;
  titleKo: string;
  titleEn: string;
}[] = [
  {
    id: 'pen',
    labelKo: '펜 도구',
    labelEn: 'Pen Tool',
    shortKo: '펜',
    shortEn: 'Pen',
    shortcut: 'P',
    titleKo: '클릭: 직선 앵커 / 드래그: 곡선 핸들 (시작점 클릭으로 닫기)',
    titleEn: 'Click: corner anchor / Drag: curve handles (Click start to close)',
  },
  {
    id: 'penAddAnchor',
    labelKo: '앵커 포인트 추가 도구',
    labelEn: 'Add Anchor Point Tool',
    shortKo: '추가',
    shortEn: 'Add+',
    badge: '+',
    shortcut: '+',
    titleKo: '경로 선 위를 클릭해 새 앵커 포인트 추가',
    titleEn: 'Click on a path segment to insert an anchor point',
  },
  {
    id: 'penDeleteAnchor',
    labelKo: '앵커 포인트 삭제 도구',
    labelEn: 'Delete Anchor Point Tool',
    shortKo: '삭제',
    shortEn: 'Del−',
    badge: '−',
    shortcut: '−',
    titleKo: '앵커 포인트를 클릭해 삭제',
    titleEn: 'Click an anchor point to remove it',
  },
  {
    id: 'penConvertPoint',
    labelKo: '포인트 변환 도구',
    labelEn: 'Convert Point Tool',
    shortKo: '변환',
    shortEn: 'Conv',
    badge: '∧',
    shortcut: '⌥',
    titleKo: '클릭: 뾰족한 각으로 변환 / 드래그: 곡선 핸들 생성·조절',
    titleEn: 'Click: convert to corner / Drag: pull smooth Bézier handles',
  },
];

const MARQUEE_OPTIONS: {
  id: MarqueeVariant;
  labelKo: string;
  labelEn: string;
  shortKo: string;
  shortEn: string;
  icon: React.ReactNode;
  titleKo: string;
  titleEn: string;
}[] = [
  {
    id: 'marqueeRect',
    labelKo: '사각형 마크',
    labelEn: 'Rect Marquee',
    shortKo: '사각마크',
    shortEn: 'RectM',
    icon: <BoxSelect size={20} />,
    titleKo: '사각형 마킹 도구 (모서리 라운드 조절 가능)',
    titleEn: 'Rectangular Marquee (supports corner radius)',
  },
  {
    id: 'marqueeEllipse',
    labelKo: '원형 마크',
    labelEn: 'Ellipse Marquee',
    shortKo: '원형마크',
    shortEn: 'OvalM',
    icon: <CircleDashed size={20} />,
    titleKo: '원형 마킹 도구 (Shift: 정원)',
    titleEn: 'Elliptical Marquee (Shift: Circle)',
  },
];

const LASSO_OPTIONS: {
  id: LassoVariant;
  labelKo: string;
  labelEn: string;
  shortKo: string;
  shortEn: string;
  icon: React.ReactNode;
  titleKo: string;
  titleEn: string;
}[] = [
  {
    id: 'lasso',
    labelKo: '일반 올가미',
    labelEn: 'Freehand Lasso',
    shortKo: '올가미',
    shortEn: 'Lasso',
    icon: <Lasso size={20} />,
    titleKo: '자유 올가미 선택 / 이미지 따기 (L)',
    titleEn: 'Freehand Lasso Cutout (L)',
  },
  {
    id: 'polygonalLasso',
    labelKo: '선형 올가미',
    labelEn: 'Polygonal Lasso',
    shortKo: '선형',
    shortEn: 'PolyL',
    icon: <Pentagon size={19} />,
    titleKo: '선형(다각형) 올가미 도구 — 닫은 후 앵커 조절 가능',
    titleEn: 'Polygonal Lasso — adjust anchors after closing',
  },
];

const TOOL_ITEMS: { id: ToolMode | 'image' | 'aiImage' | 'clipart' | 'shapeGroup' | 'divider'; labelKo: string; labelEn: string; icon: React.ReactNode; titleKo: string; titleEn: string }[] = [
  { id: 'select', labelKo: '선택', labelEn: 'Select', icon: <MousePointer2 size={20} />, titleKo: '선택 / 이동 (V)', titleEn: 'Select / Move (V)' },
  { id: 'image', labelKo: '이미지', labelEn: 'Image', icon: <ImagePlus size={20} />, titleKo: '이미지 불러오기', titleEn: 'Import Image' },
  { id: 'aiImage', labelKo: 'AI 생성', labelEn: 'AI Gen', icon: <Sparkles size={20} />, titleKo: 'AI 이미지 생성 (프롬프트 입력)', titleEn: 'Generate AI Image (Prompt)' },
  { id: 'text', labelKo: '글자', labelEn: 'Text', icon: <Type size={20} />, titleKo: '글자 추가 (T)', titleEn: 'Add Text (T)' },
  { id: 'shapeGroup', labelKo: '도형', labelEn: 'Shape', icon: <Shapes size={20} />, titleKo: '도형 도구 (클릭하여 종류 선택)', titleEn: 'Shape Tools (Click to choose)' },
  { id: 'clipart', labelKo: '클립', labelEn: 'Clip', icon: <Sticker size={20} />, titleKo: '클립아트 추가 및 사용자 등록', titleEn: 'Add & Upload Clipart' },
  { id: 'marqueeRect', labelKo: '사각마크', labelEn: 'Marquee', icon: <BoxSelect size={20} />, titleKo: '마크 도구 (클릭하여 종류 선택)', titleEn: 'Marquee Tools (Click to choose)' },
  { id: 'lasso', labelKo: '올가미', labelEn: 'Lasso', icon: <Lasso size={20} />, titleKo: '올가미 도구 (클릭하여 종류 선택)', titleEn: 'Lasso Tools (Click to choose)' },
  { id: 'pen', labelKo: '펜', labelEn: 'Pen', icon: <PenTool size={19} />, titleKo: '펜 경로 따기 (시작점/더블클릭으로 닫기)', titleEn: 'Pen Path Tool (Click start or double-click to close)' },
  { id: 'brush', labelKo: '붓', labelEn: 'Brush', icon: <Paintbrush size={20} />, titleKo: '붓 그리기 (B)', titleEn: 'Brush Draw (B)' },
  { id: 'divider', labelKo: '', labelEn: '', icon: null, titleKo: '', titleEn: '' },
  { id: 'crop', labelKo: '자르기', labelEn: 'Crop', icon: <Crop size={20} />, titleKo: '선택 이미지 자르기 (C)', titleEn: 'Crop Selected Image (C)' },
  { id: 'hand', labelKo: '손', labelEn: 'Hand', icon: <Hand size={20} />, titleKo: '캔버스 이동 (Space + 드래그)', titleEn: 'Pan Canvas (Space + Drag)' },
];

export const LeftToolRail: React.FC<LeftToolRailProps> = ({
  activeTool,
  onSelectTool,
  onInsertImage,
  onOpenImageLibrary,
  onOpenClipart,
  aiImageSettings,
  onInsertGeneratedImage,
  onOpenAiSettings,
  onNotify,
}) => {
  const { tr } = useI18n();
  const [imageMenuOpen, setImageMenuOpen] = useState(false);
  const [imageMenuPos, setImageMenuPos] = useState<{ top: number; left: number }>({ top: 0, left: 60 });
  const imageBtnRef = useRef<HTMLButtonElement | null>(null);
  const imageMenuRef = useRef<HTMLDivElement | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiMenuPos, setAiMenuPos] = useState<{ top: number; left: number }>({ top: 0, left: 60 });
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiAspect, setAiAspect] = useState<AiImageAspect>(aiImageSettings?.aspectRatio ?? '16:9');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiElapsedSec, setAiElapsedSec] = useState(0);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiHistoryOpen, setAiHistoryOpen] = useState(false);
  const [aiSavingToLibrary, setAiSavingToLibrary] = useState(false);
  const [aiSavedToLibrary, setAiSavedToLibrary] = useState(false);
  const [aiPromptHistory, setAiPromptHistory] = useState<AiPromptHistoryItem[]>(() => loadAiPromptHistory());
  const [aiPreview, setAiPreview] = useState<{
    dataUrl: string;
    prompt: string;
    usedPrompt?: string | null;
    aspectRatio: AiImageAspect;
  } | null>(null);
  const aiBtnRef = useRef<HTMLButtonElement | null>(null);
  const aiMenuRef = useRef<HTMLDivElement | null>(null);
  const aiInputRef = useRef<HTMLTextAreaElement | null>(null);

  const aiCfg = { ...DEFAULT_AI_IMAGE_SETTINGS, ...(aiImageSettings ?? {}) };
  const supportedAspects = getSupportedAiAspects(aiCfg.provider);
  const activeProviderMeta = AI_IMAGE_PROVIDERS.find((p) => p.id === aiCfg.provider) ?? AI_IMAGE_PROVIDERS[0];

  useEffect(() => {
    if (!supportedAspects.includes(aiAspect)) {
      setAiAspect(supportedAspects[0]);
    }
  }, [aiCfg.provider]);

  useEffect(() => {
    if (aiImageSettings?.aspectRatio) setAiAspect(aiImageSettings.aspectRatio);
  }, [aiImageSettings?.aspectRatio]);

  useEffect(() => {
    if (aiOpen) {
      setTimeout(() => aiInputRef.current?.focus(), 40);
    }
  }, [aiOpen]);

  useEffect(() => {
    if (!aiLoading) {
      setAiElapsedSec(0);
      return;
    }
    const start = Date.now();
    const timer = window.setInterval(() => {
      setAiElapsedSec((Date.now() - start) / 1000);
    }, 100);
    return () => window.clearInterval(timer);
  }, [aiLoading]);

  const pushAiPromptHistory = (text: string, aspectRatio: AiImageAspect) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setAiPromptHistory((prev) => {
      const next: AiPromptHistoryItem[] = [
        { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, text: trimmed, createdAt: Date.now(), aspectRatio },
        ...prev.filter((item) => item.text !== trimmed),
      ].slice(0, AI_PROMPT_HISTORY_LIMIT);
      saveAiPromptHistory(next);
      return next;
    });
  };

  const handleSelectPromptHistory = (item: AiPromptHistoryItem) => {
    setAiPrompt(item.text);
    if (item.aspectRatio && supportedAspects.includes(item.aspectRatio)) {
      setAiAspect(item.aspectRatio);
    }
    setAiError(null);
    setTimeout(() => aiInputRef.current?.focus(), 20);
  };

  const handleDeletePromptHistory = (id: string) => {
    setAiPromptHistory((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveAiPromptHistory(next);
      return next;
    });
  };

  const handleClearPromptHistory = () => {
    setAiPromptHistory([]);
    saveAiPromptHistory([]);
  };

  const handleGenerateAi = async (overridePrompt?: string) => {
    const trimmed = (overridePrompt ?? aiPrompt).trim();
    if (!trimmed || aiLoading) return;
    pushAiPromptHistory(trimmed, aiAspect);
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await generateAiImage({
        prompt: trimmed,
        aspectRatio: aiAspect,
        settings: aiCfg,
      });
      setAiPreview({
        dataUrl: res.dataUrl,
        prompt: trimmed,
        usedPrompt: res.usedPrompt,
        aspectRatio: aiAspect,
      });
      setAiSavedToLibrary(false);
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      console.error('[AI Image]', raw);
      const lower = raw.toLowerCase();
      const retryMatch = lower.match(/retry\s+after\s+(\d+)\s*s/);
      if (
        lower.includes('503') ||
        lower.includes('service_unavailable') ||
        lower.includes('service unavailable') ||
        lower.includes('at its limit') ||
        lower.includes('overloaded') ||
        lower.includes('capacity')
      ) {
        setAiError(
          retryMatch
            ? tr(
                `현재 서버 요청이 많아 일시적으로 생성이 어렵습니다. 약 ${retryMatch[1]}초 후 다시 시도하거나 설정(⚙️)에서 API 키를 입력하거나 다른 AI 도구를 선택해 주세요.`,
                `The AI server is temporarily busy. Please retry in about ${retryMatch[1]}s, add an API key, or switch providers in Settings.`
              )
            : tr(
                '현재 서버 요청이 많아 일시적으로 생성이 어렵습니다. 잠시 후 다시 시도하거나 설정(⚙️)에서 API 키를 입력하거나 다른 AI 도구를 선택해 주세요.',
                'The AI server is temporarily busy. Please try again shortly, add an API key, or switch providers in Settings.'
              )
        );
      } else if (
        lower.includes('429') ||
        lower.includes('quota') ||
        lower.includes('resource_exhausted') ||
        lower.includes('too many requests') ||
        lower.includes('rate limit')
      ) {
        setAiError(
          tr(
            '무료 사용량 또는 요청 한도가 초과되었습니다. 잠시 후 다시 시도하거나 설정(⚙️)에서 다른 AI 모델·도구를 선택해 주세요.',
            'Usage quota or rate limit exceeded. Please try again later or select another AI model/provider in Settings.'
          )
        );
      } else if (
        lower.includes('401') ||
        lower.includes('403') ||
        lower.includes('unauthorized') ||
        lower.includes('forbidden') ||
        lower.includes('invalid_api_key') ||
        lower.includes('invalid api key') ||
        lower.includes('authentication')
      ) {
        setAiError(
          tr(
            'API 키가 유효하지 않거나 권한이 없습니다. 설정(⚙️)에서 API 키를 확인해 주세요.',
            'Your API key is invalid or unauthorized. Please check it in Settings.'
          )
        );
      } else if (
        lower.includes('safety') ||
        lower.includes('content_policy') ||
        lower.includes('moderation') ||
        lower.includes('blocked') ||
        lower.includes('filtered')
      ) {
        setAiError(
          tr(
            '입력한 프롬프트가 정책에 의해 제한되었습니다. 표현을 조금 바꿔 다시 시도해 주세요.',
            'This prompt was blocked by content policy. Please rephrase and try again.'
          )
        );
      } else if (
        lower.includes('500') ||
        lower.includes('502') ||
        lower.includes('504') ||
        lower.includes('bad gateway') ||
        lower.includes('gateway timeout') ||
        lower.includes('internal server error')
      ) {
        setAiError(
          tr(
            'AI 서버에 일시적인 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.',
            'A temporary server error occurred. Please try again in a moment.'
          )
        );
      } else if (
        lower.includes('timeout') ||
        lower.includes('timed out') ||
        lower.includes('network') ||
        lower.includes('failed to fetch') ||
        lower.includes('connection')
      ) {
        setAiError(
          tr(
            '네트워크 연결이 불안정하거나 응답 시간이 초과되었습니다. 인터넷 상태를 확인한 뒤 다시 시도해 주세요.',
            'Network connection is unstable or timed out. Please check your connection and try again.'
          )
        );
      } else {
        setAiError(
          tr(
            '이미지를 생성하지 못했습니다. 잠시 후 다시 시도하거나 설정(⚙️)에서 다른 AI 모델·도구를 선택해 주세요.',
            'Could not generate the image. Please try again later or select another AI model/provider in Settings.'
          )
        );
      }
    } finally {
      setAiLoading(false);
    }
  };

  const handleApplyAiPreview = () => {
    if (!aiPreview || aiLoading) return;
    onInsertGeneratedImage?.(aiPreview.dataUrl, aiPreview.prompt, aiPreview.usedPrompt);
    setAiPreview(null);
    setAiError(null);
    setAiPrompt('');
    setAiOpen(false);
  };

  const handleCancelAiPreview = () => {
    if (aiLoading) return;
    setAiPreview(null);
    setAiError(null);
    setAiSavedToLibrary(false);
  };

  const handleSaveAiPreviewToLibrary = async () => {
    if (!aiPreview || aiLoading || aiSavingToLibrary || aiSavedToLibrary) return;
    setAiSavingToLibrary(true);
    try {
      const label = aiPreview.prompt.length > 22 ? `${aiPreview.prompt.slice(0, 22)}...` : aiPreview.prompt;
      await addLibraryImage(`AI: ${label}`, aiPreview.dataUrl);
      setAiSavedToLibrary(true);
      onNotify?.(tr('이미지 보관함에 저장했습니다.', 'Saved to Image Library.'));
    } catch (err) {
      console.error('[AI Image Library]', err);
      onNotify?.(
        tr('이미지 보관함 저장에 실패했습니다.', 'Failed to save to Image Library.')
      );
    } finally {
      setAiSavingToLibrary(false);
    }
  };
  const [lassoMenuOpen, setLassoMenuOpen] = useState(false);
  const [lastLassoTool, setLastLassoTool] = useState<LassoVariant>('lasso');
  const [marqueeMenuOpen, setMarqueeMenuOpen] = useState(false);
  const [lastMarqueeTool, setLastMarqueeTool] = useState<MarqueeVariant>('marqueeRect');
  const [penMenuOpen, setPenMenuOpen] = useState(false);
  const [lastPenTool, setLastPenTool] = useState<PenVariant>('pen');
  const [shapeMenuOpen, setShapeMenuOpen] = useState(false);
  const [lastShapeTool, setLastShapeTool] = useState<ShapeVariant>('rectangle');
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({ top: 0, left: 60 });
  const [marqueeMenuPos, setMarqueeMenuPos] = useState<{ top: number; left: number }>({ top: 0, left: 60 });
  const [penMenuPos, setPenMenuPos] = useState<{ top: number; left: number }>({ top: 0, left: 60 });
  const [shapeMenuPos, setShapeMenuPos] = useState<{ top: number; left: number }>({ top: 0, left: 60 });
  const lassoBtnRef = useRef<HTMLButtonElement | null>(null);
  const marqueeBtnRef = useRef<HTMLButtonElement | null>(null);
  const penBtnRef = useRef<HTMLButtonElement | null>(null);
  const shapeBtnRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const marqueeMenuRef = useRef<HTMLDivElement | null>(null);
  const penMenuRef = useRef<HTMLDivElement | null>(null);
  const shapeMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (activeTool === 'lasso' || activeTool === 'polygonalLasso') {
      setLastLassoTool(activeTool);
    }
    if (activeTool === 'marqueeRect' || activeTool === 'marqueeEllipse') {
      setLastMarqueeTool(activeTool);
    }
    if (isPenTool(activeTool)) {
      setLastPenTool(activeTool as PenVariant);
    }
    if (SHAPE_OPTIONS.some((o) => o.id === activeTool)) {
      setLastShapeTool(activeTool as ShapeVariant);
    }
  }, [activeTool]);

  useEffect(() => {
    if (!lassoMenuOpen && !marqueeMenuOpen && !penMenuOpen && !shapeMenuOpen && !aiOpen && !imageMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        lassoBtnRef.current?.contains(target) ||
        menuRef.current?.contains(target) ||
        marqueeBtnRef.current?.contains(target) ||
        marqueeMenuRef.current?.contains(target) ||
        penBtnRef.current?.contains(target) ||
        penMenuRef.current?.contains(target) ||
        shapeBtnRef.current?.contains(target) ||
        shapeMenuRef.current?.contains(target) ||
        aiBtnRef.current?.contains(target) ||
        aiMenuRef.current?.contains(target) ||
        imageBtnRef.current?.contains(target) ||
        imageMenuRef.current?.contains(target)
      ) return;
      setLassoMenuOpen(false);
      setMarqueeMenuOpen(false);
      setPenMenuOpen(false);
      setShapeMenuOpen(false);
      setImageMenuOpen(false);
      if (!aiLoading && !aiPreview) setAiOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLassoMenuOpen(false);
        setMarqueeMenuOpen(false);
        setPenMenuOpen(false);
        setShapeMenuOpen(false);
        setImageMenuOpen(false);
        if (!aiLoading && !aiPreview) setAiOpen(false);
      }
    };
    const closeMenu = () => {
      setLassoMenuOpen(false);
      setMarqueeMenuOpen(false);
      setPenMenuOpen(false);
      setShapeMenuOpen(false);
      setImageMenuOpen(false);
      if (!aiLoading && !aiPreview) setAiOpen(false);
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', closeMenu);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', closeMenu);
    };
  }, [lassoMenuOpen, marqueeMenuOpen, penMenuOpen, shapeMenuOpen, aiOpen, aiLoading, aiPreview, imageMenuOpen]);

  const currentLassoOption = LASSO_OPTIONS.find((opt) => opt.id === lastLassoTool) || LASSO_OPTIONS[0];
  const isLassoActive = activeTool === 'lasso' || activeTool === 'polygonalLasso';
  const currentMarqueeOption = MARQUEE_OPTIONS.find((opt) => opt.id === lastMarqueeTool) || MARQUEE_OPTIONS[0];
  const isMarqueeActive = activeTool === 'marqueeRect' || activeTool === 'marqueeEllipse';
  const currentPenOption = PEN_OPTIONS.find((opt) => opt.id === lastPenTool) || PEN_OPTIONS[0];
  const isPenActive = isPenTool(activeTool);
  const currentShapeOption = SHAPE_OPTIONS.find((opt) => opt.id === lastShapeTool) || SHAPE_OPTIONS[0];
  const isShapeActive = SHAPE_OPTIONS.some((o) => o.id === activeTool);
  const anyMenuOpen = imageMenuOpen || aiOpen || shapeMenuOpen || marqueeMenuOpen || lassoMenuOpen || penMenuOpen;

  const closeOtherMenus = (except?: 'image' | 'ai' | 'shape' | 'marquee' | 'lasso' | 'pen') => {
    if (except !== 'lasso') setLassoMenuOpen(false);
    if (except !== 'marquee') setMarqueeMenuOpen(false);
    if (except !== 'pen') setPenMenuOpen(false);
    if (except !== 'shape') setShapeMenuOpen(false);
    if (except !== 'image') setImageMenuOpen(false);
    if (except !== 'ai' && !aiLoading && !aiPreview) setAiOpen(false);
  };

  const handleToggleShapeMenu = () => {
    closeOtherMenus('shape');
    if (shapeBtnRef.current) {
      const rect = shapeBtnRef.current.getBoundingClientRect();
      setShapeMenuPos({ top: Math.min(rect.top, window.innerHeight - 360), left: rect.right + 8 });
    }
    setShapeMenuOpen((prev) => !prev);
  };

  const handleToggleLassoMenu = () => {
    closeOtherMenus('lasso');
    if (lassoBtnRef.current) {
      const rect = lassoBtnRef.current.getBoundingClientRect();
      setMenuPos({ top: rect.top, left: rect.right + 8 });
    }
    setLassoMenuOpen((prev) => !prev);
  };

  const handleToggleMarqueeMenu = () => {
    closeOtherMenus('marquee');
    if (marqueeBtnRef.current) {
      const rect = marqueeBtnRef.current.getBoundingClientRect();
      setMarqueeMenuPos({ top: rect.top, left: rect.right + 8 });
    }
    setMarqueeMenuOpen((prev) => !prev);
  };

  const handleTogglePenMenu = () => {
    closeOtherMenus('pen');
    if (penBtnRef.current) {
      const rect = penBtnRef.current.getBoundingClientRect();
      setPenMenuPos({ top: Math.min(rect.top, window.innerHeight - 280), left: rect.right + 8 });
    }
    setPenMenuOpen((prev) => !prev);
  };

  return (
    <aside className="left-rail">
      {TOOL_ITEMS.map((t) => {
        if (t.id === 'divider') {
          return <div key="tool-divider" style={{ width: '70%', height: 1, background: 'var(--border)', margin: '3px 0' }} />;
        }
        if (t.id === 'image') {
          return (
            <button
              key="image"
              ref={imageBtnRef}
              type="button"
              className={`tool-btn ${imageMenuOpen ? 'active' : ''}`}
              style={{ position: 'relative' }}
              onClick={() => {
                closeOtherMenus('image');
                if (imageBtnRef.current) {
                  const rect = imageBtnRef.current.getBoundingClientRect();
                  setImageMenuPos({ top: rect.top, left: rect.right + 8 });
                }
                setImageMenuOpen((prev) => !prev);
              }}
              title={tr('이미지 보관함 / 이미지 불러오기', 'Image Library / Import Image')}
              aria-haspopup="menu"
              aria-expanded={imageMenuOpen}
            >
              {t.icon}
              <span className="tool-label">{tr(t.labelKo, t.labelEn)}</span>
              <span
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  right: 3,
                  bottom: 3,
                  width: 0,
                  height: 0,
                  borderStyle: 'solid',
                  borderWidth: '0 0 5px 5px',
                  borderColor: 'transparent transparent currentColor transparent',
                  opacity: 0.75,
                }}
              />
            </button>
          );
        }
        if (t.id === 'aiImage') {
          return (
            <button
              key="aiImage"
              ref={aiBtnRef}
              type="button"
              className={`tool-btn ${aiOpen ? 'active' : ''}`}
              onClick={() => {
                closeOtherMenus('ai');
                setAiError(null);
                if (aiBtnRef.current) {
                  const rect = aiBtnRef.current.getBoundingClientRect();
                  setAiMenuPos({ top: Math.min(rect.top, window.innerHeight - 280), left: rect.right + 8 });
                }
                setAiOpen((prev) => !prev);
              }}
              title={tr(t.titleKo, t.titleEn)}
              aria-haspopup="dialog"
              aria-expanded={aiOpen}
            >
              {t.icon}
              <span className="tool-label">{tr(t.labelKo, t.labelEn)}</span>
            </button>
          );
        }
        if (t.id === 'shapeGroup') {
          return (
            <button
              key="shape-group"
              ref={shapeBtnRef}
              type="button"
              className={`tool-btn ${shapeMenuOpen || (!anyMenuOpen && isShapeActive) ? 'active' : ''}`}
              style={{ position: 'relative' }}
              onClick={handleToggleShapeMenu}
              title={tr(currentShapeOption.titleKo, currentShapeOption.titleEn)}
              aria-haspopup="menu"
              aria-expanded={shapeMenuOpen}
            >
              {currentShapeOption.icon}
              <span className="tool-label">{isShapeActive ? tr(currentShapeOption.shortKo, currentShapeOption.shortEn) : tr('도형', 'Shape')}</span>
              <span
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  right: 3,
                  bottom: 3,
                  width: 0,
                  height: 0,
                  borderStyle: 'solid',
                  borderWidth: '0 0 5px 5px',
                  borderColor: 'transparent transparent currentColor transparent',
                  opacity: 0.75,
                }}
              />
            </button>
          );
        }
        if (t.id === 'clipart') {
          return (
            <button
              key="clipart"
              type="button"
              className={`tool-btn ${!anyMenuOpen && activeTool === 'clipart' ? 'active' : ''}`}
              onClick={() => {
                closeOtherMenus();
                onOpenClipart();
              }}
              title={tr(t.titleKo, t.titleEn)}
            >
              {t.icon}
              <span className="tool-label">{tr(t.labelKo, t.labelEn)}</span>
            </button>
          );
        }
        if (t.id === 'marqueeRect') {
          return (
            <button
              key="marquee-group"
              ref={marqueeBtnRef}
              type="button"
              className={`tool-btn ${marqueeMenuOpen || (!anyMenuOpen && isMarqueeActive) ? 'active' : ''}`}
              style={{ position: 'relative' }}
              onClick={handleToggleMarqueeMenu}
              title={tr(currentMarqueeOption.titleKo, currentMarqueeOption.titleEn)}
              aria-haspopup="menu"
              aria-expanded={marqueeMenuOpen}
            >
              {currentMarqueeOption.icon}
              <span className="tool-label">{tr(currentMarqueeOption.shortKo, currentMarqueeOption.shortEn)}</span>
              <span
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  right: 3,
                  bottom: 3,
                  width: 0,
                  height: 0,
                  borderStyle: 'solid',
                  borderWidth: '0 0 5px 5px',
                  borderColor: 'transparent transparent currentColor transparent',
                  opacity: 0.75,
                }}
              />
            </button>
          );
        }
        if (t.id === 'lasso') {
          return (
            <button
              key="lasso-group"
              ref={lassoBtnRef}
              type="button"
              className={`tool-btn ${lassoMenuOpen || (!anyMenuOpen && isLassoActive) ? 'active' : ''}`}
              style={{ position: 'relative' }}
              onClick={handleToggleLassoMenu}
              title={tr(currentLassoOption.titleKo, currentLassoOption.titleEn)}
              aria-haspopup="menu"
              aria-expanded={lassoMenuOpen}
            >
              {currentLassoOption.icon}
              <span className="tool-label">{tr(currentLassoOption.shortKo, currentLassoOption.shortEn)}</span>
              <span
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  right: 3,
                  bottom: 3,
                  width: 0,
                  height: 0,
                  borderStyle: 'solid',
                  borderWidth: '0 0 5px 5px',
                  borderColor: 'transparent transparent currentColor transparent',
                  opacity: 0.75,
                }}
              />
            </button>
          );
        }
        if (t.id === 'pen') {
          return (
            <button
              key="pen-group"
              ref={penBtnRef}
              type="button"
              className={`tool-btn ${penMenuOpen || (!anyMenuOpen && isPenActive) ? 'active' : ''}`}
              style={{ position: 'relative' }}
              onClick={handleTogglePenMenu}
              title={tr(currentPenOption.titleKo, currentPenOption.titleEn)}
              aria-haspopup="menu"
              aria-expanded={penMenuOpen}
            >
              <span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                <PenTool size={19} />
                {currentPenOption.badge && (
                  <span style={{ position: 'absolute', left: -6, top: -5, fontSize: 10, fontWeight: 800, lineHeight: 1 }}>
                    {currentPenOption.badge}
                  </span>
                )}
              </span>
              <span className="tool-label">{tr(currentPenOption.shortKo, currentPenOption.shortEn)}</span>
              <span
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  right: 3,
                  bottom: 3,
                  width: 0,
                  height: 0,
                  borderStyle: 'solid',
                  borderWidth: '0 0 5px 5px',
                  borderColor: 'transparent transparent currentColor transparent',
                  opacity: 0.75,
                }}
              />
            </button>
          );
        }
        return (
          <button
            key={t.id}
            type="button"
            className={`tool-btn ${!anyMenuOpen && activeTool === t.id ? 'active' : ''}`}
            onClick={() => {
              closeOtherMenus();
              onSelectTool(t.id as ToolMode);
            }}
            title={tr(t.titleKo, t.titleEn)}
          >
            {t.icon}
            <span className="tool-label">{tr(t.labelKo, t.labelEn)}</span>
          </button>
        );
      })}

      {imageMenuOpen && (
        <div
          ref={imageMenuRef}
          role="menu"
          style={{
            position: 'fixed',
            top: imageMenuPos.top,
            left: imageMenuPos.left,
            zIndex: 910,
            background: 'var(--bg-panel)',
            border: '1px solid var(--border)',
            borderRadius: 10,
            padding: 6,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            minWidth: 168,
            boxShadow: '0 10px 28px rgba(0,0,0,0.35)',
          }}
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setImageMenuOpen(false);
              onOpenImageLibrary?.();
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 9,
              width: '100%',
              padding: '8px 10px',
              borderRadius: 7,
              border: '1px solid transparent',
              background: 'transparent',
              color: 'var(--text-primary)',
              fontSize: 13.5,
              fontWeight: 500,
              cursor: 'pointer',
              textAlign: 'left',
              whiteSpace: 'nowrap',
            }}
          >
            <ImageIcon size={16} />
            <span>{tr('이미지 보관함', 'Image Library')}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setImageMenuOpen(false);
              onInsertImage();
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 9,
              width: '100%',
              padding: '8px 10px',
              borderRadius: 7,
              border: '1px solid transparent',
              background: 'transparent',
              color: 'var(--text-primary)',
              fontSize: 13.5,
              fontWeight: 500,
              cursor: 'pointer',
              textAlign: 'left',
              whiteSpace: 'nowrap',
            }}
          >
            <FolderOpen size={16} />
            <span>{tr('이미지 불러오기', 'Import Image')}</span>
          </button>
        </div>
      )}

      {aiOpen && (
        <div
          ref={aiMenuRef}
          style={{
            position: 'fixed',
            top: aiPreview || aiHistoryOpen ? Math.max(12, Math.min(aiMenuPos.top, window.innerHeight - 460)) : aiMenuPos.top,
            left: aiMenuPos.left,
            zIndex: 920,
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'stretch',
            maxWidth: 'calc(100vw - 84px)',
          }}
        >
          <div
            role="dialog"
            style={{
              position: 'relative',
              zIndex: 2,
              background: 'var(--bg-panel)',
              border: '1px solid var(--border)',
              borderRadius: 12,
              padding: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 11,
              width: 440,
              maxWidth: aiPreview ? 'min(440px, 50vw)' : 'calc(100vw - 84px)',
              flexShrink: 1,
              boxShadow: '0 14px 36px rgba(0,0,0,0.45)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <Sparkles size={16} color="var(--accent)" />
                <span style={{ fontSize: 15, fontWeight: 700 }}>{tr('AI 이미지 생성', 'AI Image Generation')}</span>
              </div>
              <button
                type="button"
                className="btn btn-icon btn-sm"
                title={tr('AI 도구 설정 열기', 'Open AI Provider Settings')}
                onClick={() => {
                  setAiOpen(false);
                  onOpenAiSettings?.();
                }}
              >
                <Settings size={14} />
              </button>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 13, color: 'var(--text-muted)' }}>
              <span>{tr('사용 도구', 'Provider')}</span>
              <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
                {tr(activeProviderMeta.labelKo, activeProviderMeta.labelEn)} ({tr(activeProviderMeta.badgeKo, activeProviderMeta.badgeEn)})
              </span>
            </div>
            <div className={`ai-prompt-wrap ${aiLoading ? 'is-generating' : ''}`}>
              <textarea
                ref={aiInputRef}
                className="input"
                rows={3}
                value={aiPrompt}
                disabled={aiLoading}
                onChange={(e) => setAiPrompt(e.target.value)}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleGenerateAi();
                  } else if (e.key === 'Escape' && !aiLoading && !aiPreview) {
                    setAiOpen(false);
                  }
                }}
                placeholder={tr('생성할 이미지 프롬프트를 입력하세요... (Enter: 생성)', 'Describe the image to generate... (Enter to submit)')}
                style={{ width: '100%', resize: 'none', lineHeight: 1.5, fontSize: 14, padding: '10px 12px', display: 'block' }}
              />
              {aiLoading && (
                <div className="ai-aurora-overlay" aria-live="polite">
                  <div className="ai-aurora-content">
                    <Sparkles size={18} />
                    <span style={{ fontSize: 14, fontWeight: 700, letterSpacing: 0.2 }}>
                      {tr('AI 이미지 생성 중...', 'Generating AI Image...')}
                    </span>
                    <span style={{ fontSize: 13, fontFamily: 'var(--font-mono)', opacity: 0.94 }}>
                      {aiElapsedSec.toFixed(1)}s
                    </span>
                  </div>
                </div>
              )}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${supportedAspects.length}, 1fr)`, gap: 6 }}>
              {supportedAspects.map((id) => {
                const meta = AI_ASPECT_META[id];
                const active = aiAspect === id;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`btn btn-sm ${active ? 'btn-active' : ''}`}
                    title={tr(meta.hintKo, meta.hintEn)}
                    style={{
                      fontSize: 12.5,
                      height: 36,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                    }}
                    disabled={aiLoading}
                    onClick={() => setAiAspect(id)}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        display: 'inline-block',
                        width: meta.w,
                        height: meta.h,
                        borderRadius: 2,
                        border: '1.5px solid currentColor',
                        background: active ? 'currentColor' : 'transparent',
                        opacity: active ? 0.9 : 0.72,
                        flexShrink: 0,
                      }}
                    />
                    <span>{id}</span>
                  </button>
                );
              })}
            </div>
            {aiError && (
              <div style={{ fontSize: 13, color: 'var(--status-red)', lineHeight: 1.45, wordBreak: 'break-word' }}>
                {aiError}
              </div>
            )}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                type="button"
                className={`btn ${aiHistoryOpen ? 'btn-active' : ''}`}
                style={{
                  height: 36,
                  padding: '0 12px',
                  fontSize: 13,
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
                onClick={() => setAiHistoryOpen((prev) => !prev)}
                aria-expanded={aiHistoryOpen}
              >
                <History size={14} />
                {tr('프롬프트 사용 목록', 'Prompt History')}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={{ flex: 1, height: 36, fontSize: 14, fontWeight: 600, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
                disabled={aiLoading || !aiPrompt.trim()}
                onClick={() => handleGenerateAi()}
              >
                <Sparkles size={13} />
                {aiLoading
                  ? tr(`이미지 생성 중... (${aiElapsedSec.toFixed(1)}초)`, `Generating... (${aiElapsedSec.toFixed(1)}s)`)
                  : tr('이미지 생성', 'Generate Image')}
              </button>
            </div>
          </div>

          <div
            className={`ai-history-drawer ${aiHistoryOpen ? 'is-open' : ''}`}
            aria-hidden={!aiHistoryOpen}
          >
            <div className="ai-history-drawer-inner">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                  <History size={15} color="var(--accent)" />
                  <span style={{ fontSize: 14, fontWeight: 700, whiteSpace: 'nowrap' }}>
                    {tr('프롬프트 사용 목록', 'Prompt History')}
                  </span>
                  <span style={{ fontSize: 11.5, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                    {aiPromptHistory.length}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  {aiPromptHistory.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ height: 26, padding: '0 8px', fontSize: 11.5 }}
                      onClick={handleClearPromptHistory}
                      title={tr('모든 프롬프트 기록 삭제', 'Clear all prompt history')}
                    >
                      {tr('전체 삭제', 'Clear')}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-icon btn-sm"
                    style={{ width: 26, height: 26 }}
                    onClick={() => setAiHistoryOpen(false)}
                    title={tr('닫기', 'Close')}
                  >
                    <X size={13} />
                  </button>
                </div>
              </div>

              {aiPromptHistory.length === 0 ? (
                <div
                  style={{
                    flex: 1,
                    minHeight: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 12.5,
                    color: 'var(--text-muted)',
                    textAlign: 'center',
                    padding: '16px 10px',
                    borderRadius: 8,
                    border: '1px dashed var(--border)',
                  }}
                >
                  {tr('저장된 프롬프트가 없습니다.', 'No saved prompts yet.')}
                </div>
              ) : (
                <div
                  style={{
                    flex: 1,
                    minHeight: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                    overflowY: 'auto',
                    paddingRight: 2,
                  }}
                >
                  {aiPromptHistory.map((item) => (
                    <div
                      key={item.id}
                      role="button"
                      tabIndex={0}
                      className="ai-history-item"
                      onClick={() => handleSelectPromptHistory(item)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectPromptHistory(item);
                        }
                      }}
                      title={tr('클릭해서 프롬프트 불러오기', 'Click to reuse prompt')}
                    >
                      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <span
                          style={{
                            fontSize: 12.5,
                            lineHeight: 1.45,
                            wordBreak: 'break-word',
                            display: '-webkit-box',
                            WebkitLineClamp: 3,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                          }}
                        >
                          {item.text}
                        </span>
                        {item.aspectRatio && (
                          <span style={{ fontSize: 11, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                            {item.aspectRatio}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        className="btn btn-icon btn-sm"
                        style={{ width: 24, height: 24, flexShrink: 0, opacity: 0.78 }}
                        title={tr('삭제', 'Delete')}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeletePromptHistory(item.id);
                        }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {aiPreview && (
            <div
              role="dialog"
              aria-label={tr('AI 이미지 미리보기', 'AI Image Preview')}
              style={{
                alignSelf: 'flex-start',
                marginLeft: 10,
                background: 'var(--bg-panel)',
                border: '1px solid var(--border)',
                borderRadius: 12,
                padding: 14,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                width: 420,
                maxWidth: 'min(420px, 46vw)',
                maxHeight: 'calc(100vh - 24px)',
                flexShrink: 1,
                boxShadow: '0 14px 36px rgba(0,0,0,0.45)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <ImageIcon size={16} color="var(--accent)" />
                  <span style={{ fontSize: 15, fontWeight: 700 }}>{tr('미리보기', 'Preview')}</span>
                </div>
                <span
                  style={{
                    fontSize: 11.5,
                    fontWeight: 600,
                    color: 'var(--text-muted)',
                    background: 'var(--bg-elevated, rgba(255,255,255,0.06))',
                    border: '1px solid var(--border)',
                    borderRadius: 6,
                    padding: '2px 7px',
                  }}
                >
                  {aiPreview.aspectRatio}
                </span>
              </div>

              <div
                style={{
                  position: 'relative',
                  width: '100%',
                  minHeight: 180,
                  maxHeight: 340,
                  borderRadius: 8,
                  border: '1px solid var(--border)',
                  background: 'rgba(0,0,0,0.22)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  padding: 6,
                }}
              >
                <img
                  src={aiPreview.dataUrl}
                  alt={aiPreview.prompt}
                  style={{
                    maxWidth: '100%',
                    maxHeight: 326,
                    objectFit: 'contain',
                    borderRadius: 6,
                    display: 'block',
                  }}
                />
                {aiLoading && (
                  <div className="ai-aurora-overlay" aria-live="polite">
                    <div className="ai-aurora-content">
                      <Sparkles size={18} />
                      <span style={{ fontSize: 13.5, fontWeight: 700 }}>
                        {tr('다시 생성 중...', 'Regenerating...')}
                      </span>
                      <span style={{ fontSize: 12.5, fontFamily: 'var(--font-mono)', opacity: 0.94 }}>
                        {aiElapsedSec.toFixed(1)}s
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {aiPreview.usedPrompt && aiPreview.usedPrompt !== aiPreview.prompt && (
                <div
                  title={aiPreview.usedPrompt}
                  style={{
                    fontSize: 12,
                    color: 'var(--text-muted)',
                    lineHeight: 1.4,
                    overflow: 'hidden',
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                  }}
                >
                  {aiPreview.usedPrompt}
                </div>
              )}

              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ flex: 1.2, height: 36, fontSize: 13.5, fontWeight: 600, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
                  disabled={aiLoading}
                  onClick={handleApplyAiPreview}
                >
                  <Check size={14} />
                  {tr('적용', 'Apply')}
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{ flex: 1.1, height: 36, fontSize: 13.5, fontWeight: 600, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
                  disabled={aiLoading}
                  onClick={() => handleGenerateAi(aiPrompt.trim() || aiPreview.prompt)}
                >
                  <RefreshCw size={13} />
                  {tr('다시 생성', 'Regenerate')}
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{ flex: 0.9, height: 36, fontSize: 13.5, fontWeight: 600, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
                  disabled={aiLoading}
                  onClick={handleCancelAiPreview}
                >
                  <X size={14} />
                  {tr('취소', 'Cancel')}
                </button>
              </div>
              <button
                type="button"
                className="btn"
                style={{
                  width: '100%',
                  height: 34,
                  fontSize: 13,
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
                disabled={aiLoading || aiSavingToLibrary || aiSavedToLibrary}
                onClick={handleSaveAiPreviewToLibrary}
              >
                {aiSavedToLibrary ? <Check size={14} /> : <FolderPlus size={14} />}
                {aiSavingToLibrary
                  ? tr('보관함에 추가 중...', 'Adding to Library...')
                  : aiSavedToLibrary
                    ? tr('이미지 보관함에 추가됨', 'Added to Image Library')
                    : tr('이미지 보관함에 추가', 'Add to Image Library')}
              </button>
            </div>
          )}
        </div>
      )}

      {shapeMenuOpen && (
        <div
          ref={shapeMenuRef}
          role="menu"
          style={{
            position: 'fixed',
            top: shapeMenuPos.top,
            left: shapeMenuPos.left,
            zIndex: 900,
            background: 'var(--bg-panel)',
            border: '1px solid var(--border)',
            borderRadius: 10,
            padding: 6,
            display: 'flex',
            flexDirection: 'column',
            gap: 3,
            minWidth: 185,
            boxShadow: '0 10px 28px rgba(0,0,0,0.38)',
          }}
        >
          {SHAPE_OPTIONS.map((opt) => {
            const selected = activeTool === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="menuitem"
                onClick={() => {
                  setLastShapeTool(opt.id);
                  onSelectTool(opt.id);
                  setShapeMenuOpen(false);
                }}
                title={tr(opt.titleKo, opt.titleEn)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 9,
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: 7,
                  border: selected ? '1px solid var(--accent)' : '1px solid transparent',
                  background: selected ? 'var(--accent-soft, rgba(255,149,0,0.16))' : 'transparent',
                  color: selected ? 'var(--accent-text)' : 'var(--text-primary)',
                  fontSize: 13,
                  fontWeight: selected ? 600 : 500,
                  cursor: 'pointer',
                  textAlign: 'left',
                  whiteSpace: 'nowrap',
                }}
              >
                {opt.icon}
                <span>{tr(opt.labelKo, opt.labelEn)}</span>
              </button>
            );
          })}
        </div>
      )}

      {penMenuOpen && (
        <div
          ref={penMenuRef}
          role="menu"
          style={{
            position: 'fixed',
            top: penMenuPos.top,
            left: penMenuPos.left,
            zIndex: 900,
            background: 'var(--bg-panel)',
            border: '1px solid var(--border)',
            borderRadius: 10,
            padding: 6,
            display: 'flex',
            flexDirection: 'column',
            gap: 3,
            minWidth: 210,
            boxShadow: '0 10px 28px rgba(0,0,0,0.38)',
          }}
        >
          {PEN_OPTIONS.map((opt) => {
            const selected = activeTool === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="menuitem"
                onClick={() => {
                  setLastPenTool(opt.id);
                  onSelectTool(opt.id);
                  setPenMenuOpen(false);
                }}
                title={tr(opt.titleKo, opt.titleEn)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: 7,
                  border: selected ? '1px solid var(--accent)' : '1px solid transparent',
                  background: selected ? 'var(--accent-soft, rgba(255,149,0,0.16))' : 'transparent',
                  color: selected ? 'var(--accent-text)' : 'var(--text-primary)',
                  fontSize: 13,
                  fontWeight: selected ? 600 : 500,
                  cursor: 'pointer',
                  textAlign: 'left',
                  whiteSpace: 'nowrap',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
                  <span style={{ position: 'relative', display: 'inline-flex', width: 18, justifyContent: 'center' }}>
                    {opt.id === 'penConvertPoint' ? (
                      <span style={{ fontSize: 15, fontWeight: 700, lineHeight: 1 }}>∧</span>
                    ) : (
                      <PenTool size={15} />
                    )}
                    {opt.badge && opt.id !== 'penConvertPoint' && (
                      <span style={{ position: 'absolute', left: -3, top: -5, fontSize: 10, fontWeight: 800, lineHeight: 1 }}>
                        {opt.badge}
                      </span>
                    )}
                  </span>
                  <span>{tr(opt.labelKo, opt.labelEn)}</span>
                </span>
                {opt.shortcut && (
                  <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>{opt.shortcut}</span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {marqueeMenuOpen && (
        <div
          ref={marqueeMenuRef}
          role="menu"
          style={{
            position: 'fixed',
            top: marqueeMenuPos.top,
            left: marqueeMenuPos.left,
            zIndex: 900,
            background: 'var(--bg-panel)',
            border: '1px solid var(--border)',
            borderRadius: 10,
            padding: 6,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            minWidth: 156,
            boxShadow: '0 10px 28px rgba(0,0,0,0.35)',
          }}
        >
          {MARQUEE_OPTIONS.map((opt) => {
            const selected = activeTool === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="menuitem"
                onClick={() => {
                  setLastMarqueeTool(opt.id);
                  onSelectTool(opt.id);
                  setMarqueeMenuOpen(false);
                }}
                title={tr(opt.titleKo, opt.titleEn)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: 7,
                  border: selected ? '1px solid var(--accent)' : '1px solid transparent',
                  background: selected ? 'var(--accent-soft, rgba(255,149,0,0.16))' : 'transparent',
                  color: selected ? 'var(--accent-text)' : 'var(--text-primary)',
                  fontSize: 13,
                  fontWeight: selected ? 600 : 500,
                  cursor: 'pointer',
                  textAlign: 'left',
                  whiteSpace: 'nowrap',
                }}
              >
                {opt.icon}
                <span>{tr(opt.labelKo, opt.labelEn)}</span>
              </button>
            );
          })}
        </div>
      )}

      {lassoMenuOpen && (
        <div
          ref={menuRef}
          role="menu"
          style={{
            position: 'fixed',
            top: menuPos.top,
            left: menuPos.left,
            zIndex: 900,
            background: 'var(--bg-panel)',
            border: '1px solid var(--border)',
            borderRadius: 10,
            padding: 6,
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            minWidth: 156,
            boxShadow: '0 10px 28px rgba(0,0,0,0.35)',
          }}
        >
          {LASSO_OPTIONS.map((opt) => {
            const selected = activeTool === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="menuitem"
                onClick={() => {
                  setLastLassoTool(opt.id);
                  onSelectTool(opt.id);
                  setLassoMenuOpen(false);
                }}
                title={tr(opt.titleKo, opt.titleEn)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: 7,
                  border: selected ? '1px solid var(--accent)' : '1px solid transparent',
                  background: selected ? 'var(--accent-soft, rgba(255,149,0,0.16))' : 'transparent',
                  color: selected ? 'var(--accent-text)' : 'var(--text-primary)',
                  fontSize: 13,
                  fontWeight: selected ? 600 : 500,
                  cursor: 'pointer',
                  textAlign: 'left',
                  whiteSpace: 'nowrap',
                }}
              >
                {opt.icon}
                <span>{tr(opt.labelKo, opt.labelEn)}</span>
              </button>
            );
          })}
        </div>
      )}
    </aside>
  );
};
