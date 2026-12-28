import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  defaultAdjustments,
  defaultBorder,
  defaultShadow,
  type BannerDocument,
  type CanvasLayer,
} from '../../types/editor';
import type { StarterTemplate } from '../starterTemplates';
import { uid } from './helpers';

// 27 freshly AI-generated, subject-matched WebP images (zero user-provided images/ samples)
import tech1 from '../../assets/templates/tech-1.webp';
import tech2 from '../../assets/templates/tech-2.webp';
import tech3 from '../../assets/templates/tech-3.webp';
import tech4 from '../../assets/templates/tech-4.webp';
import tech5 from '../../assets/templates/tech-5.webp';
import tech6 from '../../assets/templates/tech-6.webp';
import vlog1 from '../../assets/templates/vlog-1.webp';
import vlog2 from '../../assets/templates/vlog-2.webp';
import game1 from '../../assets/templates/game-1.webp';
import game2 from '../../assets/templates/game-2.webp';
import food1 from '../../assets/templates/food-1.webp';
import food2 from '../../assets/templates/food-2.webp';
import food3 from '../../assets/templates/food-3.webp';
import edu1 from '../../assets/templates/edu-1.webp';
import edu2 from '../../assets/templates/edu-2.webp';
import edu3 from '../../assets/templates/edu-3.webp';
import edu4 from '../../assets/templates/edu-4.webp';
import edu5 from '../../assets/templates/edu-5.webp';
import edu6 from '../../assets/templates/edu-6.webp';
import music1 from '../../assets/templates/music-1.webp';
import music2 from '../../assets/templates/music-2.webp';
import travel1 from '../../assets/templates/travel-1.webp';
import travel2 from '../../assets/templates/travel-2.webp';
import biz1 from '../../assets/templates/biz-1.webp';
import pet1 from '../../assets/templates/pet-1.webp';
import pet2 from '../../assets/templates/pet-2.webp';
import pet3 from '../../assets/templates/pet-3.webp';
import fit1 from '../../assets/templates/fit-1.webp';
import fit2 from '../../assets/templates/fit-2.webp';
import beauty1 from '../../assets/templates/beauty-1.webp';
import beauty2 from '../../assets/templates/beauty-2.webp';
import ent2 from '../../assets/templates/ent-2.webp';
import kids1 from '../../assets/templates/kids-1.webp';
import kids2 from '../../assets/templates/kids-2.webp';
import auto1 from '../../assets/templates/auto-1.webp';

interface TemplateImageSpec {
  bgSrc: string;
  bgOpacity?: number;
  frameSrc?: string;
  frameSrcAlt?: string;
}

// Strict per-template subject-matched mapping across all 14 categories
const TEMPLATE_IMAGE_MAP: Record<string, TemplateImageSpec> = {
  // === 테크 · IT (8) ===
  'tech-review': { bgSrc: tech1, bgOpacity: 0.28 },
  'dev-terminal': { bgSrc: tech1, bgOpacity: 0.24 },
  'tech-blueprint': { bgSrc: tech1, bgOpacity: 0.22 },
  'tech-ai-minimal': { bgSrc: tech2, bgOpacity: 0.22 },
  'tech-cyber-bento': { bgSrc: tech1, bgOpacity: 0.28 },
  'tech-apple-keynote': { bgSrc: tech1, bgOpacity: 0.22 },
  'tech-desk-setup': { bgSrc: tech2, bgOpacity: 0.26 },
  'tech-mobile-review': { bgSrc: tech1, bgOpacity: 0.24 },
  'tech-creator-unboxing': { bgSrc: tech3, bgOpacity: 0.34 },
  'tech-creator-gear-list': { bgSrc: tech4, bgOpacity: 0.22, frameSrc: tech4 },
  'tech-creator-app-tips': { bgSrc: tech5, bgOpacity: 0.34 },
  'tech-creator-compare': { bgSrc: tech6, bgOpacity: 0.42 },

  // === 브이로그 · 일상 (8) ===
  'vlog-collage': { bgSrc: vlog1, bgOpacity: 0.14, frameSrc: vlog1, frameSrcAlt: vlog2 },
  'vlog-film-strip': { bgSrc: vlog1, bgOpacity: 0.28 },
  'vlog-minimal-mono': { bgSrc: vlog1, bgOpacity: 0.14 },
  'vlog-pastel-sky': { bgSrc: vlog1, bgOpacity: 0.16 },
  'vlog-city-night': { bgSrc: vlog2, bgOpacity: 0.40 },
  'vlog-coffee-morning': { bgSrc: vlog1, bgOpacity: 0.24 },
  'vlog-scrapbook-zine': { bgSrc: vlog1, bgOpacity: 0.16 },
  'vlog-season-window': { bgSrc: vlog1, bgOpacity: 0.18 },

  // === 게임 · 라이브 (8) ===
  'gaming-esports': { bgSrc: game1, bgOpacity: 0.30 },
  'game-retro-arcade': { bgSrc: game1, bgOpacity: 0.26 },
  'game-tactical-hud': { bgSrc: game1, bgOpacity: 0.28 },
  'game-cozy-island': { bgSrc: game2, bgOpacity: 0.28 },
  'game-cyberpunk-glitch': { bgSrc: game1, bgOpacity: 0.32 },
  'game-rpg-fantasy': { bgSrc: game2, bgOpacity: 0.24 },
  'game-vtuber-pop': { bgSrc: game2, bgOpacity: 0.24 },
  'game-speedrun-timer': { bgSrc: game1, bgOpacity: 0.26 },

  // === 요리 · 레시피 (8) ===
  'cooking-plate': { bgSrc: food1, bgOpacity: 0.26, frameSrc: food1 },
  'korean-food-brush': { bgSrc: food1, bgOpacity: 0.26 },
  'cafe-bakery': { bgSrc: food2, bgOpacity: 0.28 },
  'cooking-midnight-bar': { bgSrc: food1, bgOpacity: 0.28 },
  'cooking-ramen-izakaya': { bgSrc: food1, bgOpacity: 0.34 },
  'cooking-brunch-bistro': { bgSrc: food2, bgOpacity: 0.22 },
  'cooking-vegan-fresh': { bgSrc: food3, bgOpacity: 0.26 },
  'cooking-dessert-patisserie': { bgSrc: food2, bgOpacity: 0.22 },

  // === 교육 · 강의 (8) ===
  'education-pillars': { bgSrc: edu1, bgOpacity: 0.24 },
  'history-archive': { bgSrc: edu1, bgOpacity: 0.28 },
  'book-essay': { bgSrc: edu1, bgOpacity: 0.16 },
  'edu-chalk-lecture': { bgSrc: edu1, bgOpacity: 0.22 },
  'edu-math-geometry': { bgSrc: edu1, bgOpacity: 0.12 },
  'edu-lang-flashcard': { bgSrc: edu1, bgOpacity: 0.22 },
  'edu-science-cosmos': { bgSrc: edu2, bgOpacity: 0.44 },
  'edu-study-with-me': { bgSrc: edu1, bgOpacity: 0.32 },
  'edu-video-edit-timeline': { bgSrc: edu3, bgOpacity: 0.38 },
  'edu-video-prod-cinema': { bgSrc: edu4, bgOpacity: 0.44 },
  'edu-ai-video-studio': { bgSrc: edu5, bgOpacity: 0.40 },
  'edu-vibe-coding-flow': { bgSrc: edu6, bgOpacity: 0.38 },

  // === 음악 · 오디오 (8) ===
  'music-vinyl': { bgSrc: music1, bgOpacity: 0.30 },
  'music-acoustic-stage': { bgSrc: music2, bgOpacity: 0.38 },
  'music-cassette-lofi': { bgSrc: music1, bgOpacity: 0.26 },
  'music-classic-hall': { bgSrc: music2, bgOpacity: 0.26 },
  'music-synth-wave': { bgSrc: music1, bgOpacity: 0.26 },
  'music-studio-daw': { bgSrc: music1, bgOpacity: 0.28 },
  'music-jazz-lounge': { bgSrc: music2, bgOpacity: 0.28 },
  'music-kpop-stage': { bgSrc: music1, bgOpacity: 0.28 },

  // === 여행 · 사진 (8) ===
  'travel-editorial': { bgSrc: travel1, bgOpacity: 0.38 },
  'camping-outdoor': { bgSrc: travel1, bgOpacity: 0.32 },
  'travel-boarding-pass': { bgSrc: travel2, bgOpacity: 0.30 },
  'travel-photo-gallery': { bgSrc: travel1, bgOpacity: 0.28 },
  'travel-passport-stamps': { bgSrc: travel1, bgOpacity: 0.18 },
  'travel-ocean-resort': { bgSrc: travel2, bgOpacity: 0.38 },
  'travel-viewfinder-rec': { bgSrc: travel1, bgOpacity: 0.32 },
  'travel-train-window': { bgSrc: travel1, bgOpacity: 0.36 },

  // === 비즈니스 · 뉴스 (8) ===
  'business-exec': { bgSrc: biz1, bgOpacity: 0.24 },
  'biz-economy-ticker': { bgSrc: biz1, bgOpacity: 0.30 },
  'biz-editorial-navy': { bgSrc: biz1, bgOpacity: 0.14 },
  'biz-startup-orange': { bgSrc: biz1, bgOpacity: 0.22 },
  'biz-global-news': { bgSrc: biz1, bgOpacity: 0.34 },
  'biz-realestate-arch': { bgSrc: biz1, bgOpacity: 0.28 },
  'biz-finance-wealth': { bgSrc: biz1, bgOpacity: 0.24 },
  'biz-interview-talk': { bgSrc: biz1, bgOpacity: 0.20 },

  // === 반려동물 · 일상 (8) — 강아지/고양이/물생활 정확 매칭 ===
  'pet-diary': { bgSrc: pet1, bgOpacity: 0.16 },
  'pet-cat-midnight': { bgSrc: pet2, bgOpacity: 0.34 },
  'pet-dog-park': { bgSrc: pet1, bgOpacity: 0.26 },
  'pet-photo-split': { bgSrc: pet1, bgOpacity: 0.14, frameSrc: pet1 },
  'pet-polaroid-wall': { bgSrc: pet1, bgOpacity: 0.14, frameSrc: pet1, frameSrcAlt: pet2 },
  'pet-cafe-badge': { bgSrc: pet1, bgOpacity: 0.18 },
  'pet-aquarium-calm': { bgSrc: pet3, bgOpacity: 0.38 },
  'pet-cat-editorial': { bgSrc: pet2, bgOpacity: 0.32 },

  // === 운동 · 피트니스 (8) ===
  'fitness-routine': { bgSrc: fit1, bgOpacity: 0.30 },
  'fit-running-track': { bgSrc: fit1, bgOpacity: 0.22 },
  'fit-yoga-calm': { bgSrc: fit2, bgOpacity: 0.26 },
  'fit-gym-neon': { bgSrc: fit1, bgOpacity: 0.34 },
  'fit-boxing-ring': { bgSrc: fit1, bgOpacity: 0.28 },
  'fit-cycling-aero': { bgSrc: travel1, bgOpacity: 0.26 },
  'fit-diet-mealprep': { bgSrc: food3, bgOpacity: 0.20 },
  'fit-outdoor-hiking': { bgSrc: travel1, bgOpacity: 0.36 },

  // === 뷰티 · 패션 (8) ===
  'beauty-magazine': { bgSrc: beauty2, bgOpacity: 0.20 },
  'beauty-atelier-noir': { bgSrc: beauty1, bgOpacity: 0.24 },
  'beauty-skincare-sage': { bgSrc: beauty1, bgOpacity: 0.20 },
  'beauty-street-look': { bgSrc: beauty2, bgOpacity: 0.22 },
  'beauty-glossy-pink': { bgSrc: beauty2, bgOpacity: 0.24 },
  'beauty-perfume-glass': { bgSrc: beauty1, bgOpacity: 0.28 },
  'beauty-color-palette': { bgSrc: beauty2, bgOpacity: 0.16 },
  'beauty-runway-red': { bgSrc: beauty2, bgOpacity: 0.22 },

  // === 엔터 · 예능 (8) ===
  'comedy-pop': { bgSrc: ent2, bgOpacity: 0.14 },
  'ent-podcast-mic': { bgSrc: music1, bgOpacity: 0.26 },
  'ent-movie-cinema': { bgSrc: ent2, bgOpacity: 0.42 },
  'ent-short-challenge': { bgSrc: ent2, bgOpacity: 0.18 },
  'ent-retro-tv': { bgSrc: ent2, bgOpacity: 0.22 },
  'ent-mystery-thriller': { bgSrc: ent2, bgOpacity: 0.30 },
  'ent-webtoon-comic': { bgSrc: ent2, bgOpacity: 0.14 },
  'ent-award-show': { bgSrc: ent2, bgOpacity: 0.34 },

  // === 키즈 · 육아 (8) ===
  'kids-storybook': { bgSrc: kids1, bgOpacity: 0.18 },
  'kids-crayon-note': { bgSrc: kids1, bgOpacity: 0.16 },
  'kids-parenting-warm': { bgSrc: kids1, bgOpacity: 0.16 },
  'kids-bedtime-stars': { bgSrc: kids2, bgOpacity: 0.40 },
  'kids-space-rocket': { bgSrc: edu2, bgOpacity: 0.38 },
  'kids-blocks-play': { bgSrc: kids1, bgOpacity: 0.24 },
  'kids-nature-forest': { bgSrc: game2, bgOpacity: 0.22 },
  'kids-baby-album': { bgSrc: kids1, bgOpacity: 0.14 },

  // === 자동차 · 취미 (8) ===
  'auto-gauge': { bgSrc: auto1, bgOpacity: 0.36 },
  'auto-ev-clean': { bgSrc: auto1, bgOpacity: 0.28 },
  'auto-classic-garage': { bgSrc: auto1, bgOpacity: 0.30 },
  'auto-jdm-drift': { bgSrc: auto1, bgOpacity: 0.40 },
  'auto-camping-van': { bgSrc: travel1, bgOpacity: 0.30 },
};

const PLACEHOLDER_HELPER_NAMES = new Set([
  '사진 안내',
  '원형 안내',
  '프로필 안내',
  '콜라주 안내 데코',
]);

const PHOTO_FRAME_PATTERNS = [
  '사진 프레임',
  '사진 영역',
  '프로필 원형 테두리',
  '작품 사진 원형',
];

function getHexLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 0.2;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function makeBgPhotoLayer(src: string, opacity: number): CanvasLayer {
  return {
    id: uid(),
    name: '테마 배경 이미지',
    type: 'image',
    visible: true,
    locked: false,
    opacity,
    blendMode: 'source-over',
    x: 0,
    y: 0,
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT,
    rotation: 0,
    props: {
      src,
      naturalWidth: 1280,
      naturalHeight: 720,
      flipX: false,
      flipY: false,
      crop: { x: 0, y: 0, w: 1, h: 1 },
      border: defaultBorder(),
      shadow: defaultShadow(),
      adjustments: defaultAdjustments(),
    },
  };
}

function isPhotoFrameLayer(layer: CanvasLayer): boolean {
  if (layer.type !== 'shape') return false;
  return PHOTO_FRAME_PATTERNS.some((p) => layer.name.includes(p));
}

export function enhanceTemplatesWithImages(templates: StarterTemplate[]): StarterTemplate[] {
  return templates.map((tpl) => {
    const spec = TEMPLATE_IMAGE_MAP[tpl.id];
    if (!spec) return tpl;

    return {
      ...tpl,
      create: (): BannerDocument => {
        const doc = tpl.create();
        const isLight = getHexLuminance(doc.background.color1) >= 0.48;
        const bgOpacity = spec.bgOpacity ?? (isLight ? 0.15 : 0.26);

        let filledFrameCount = 0;
        const updatedLayers: CanvasLayer[] = [];

        for (const layer of doc.layers) {
          if (spec.frameSrc && isPhotoFrameLayer(layer) && layer.type === 'shape' && !layer.props.imageFill) {
            const frameSrc =
              filledFrameCount % 2 === 1 && spec.frameSrcAlt ? spec.frameSrcAlt : spec.frameSrc;
            filledFrameCount++;
            updatedLayers.push({
              ...layer,
              props: {
                ...layer.props,
                imageFill: {
                  src: frameSrc,
                  naturalWidth: 1280,
                  naturalHeight: 720,
                  scale: 1,
                  offsetX: 0,
                  offsetY: 0,
                },
              },
            });
          } else {
            updatedLayers.push(layer);
          }
        }

        const finalLayers =
          filledFrameCount > 0
            ? updatedLayers.filter((l) => !PLACEHOLDER_HELPER_NAMES.has(l.name))
            : updatedLayers;

        const bgLayer = makeBgPhotoLayer(spec.bgSrc, bgOpacity);

        return {
          ...doc,
          layers: [bgLayer, ...finalLayers],
        };
      },
    };
  });
}
