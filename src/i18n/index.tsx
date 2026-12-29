import React, { createContext, useContext, useEffect, useMemo } from 'react';
import type { AppLanguage } from '../types/editor';

export type Language = AppLanguage;

export interface I18nContextValue {
  lang: Language;
  isKo: boolean;
  setLang: (next: Language) => void;
  toggleLang: () => void;
  tr: (ko: string, en: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export const I18nProvider: React.FC<{
  lang: Language;
  onChangeLang: (next: Language) => void;
  children: React.ReactNode;
}> = ({ lang, onChangeLang, children }) => {
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title =
      lang === 'ko'
        ? '아트마루 (ArtMaru) — 유튜브 배너 제작'
        : 'ArtMaru — YouTube Banner Creator';
  }, [lang]);

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      isKo: lang === 'ko',
      setLang: onChangeLang,
      toggleLang: () => onChangeLang(lang === 'ko' ? 'en' : 'ko'),
      tr: (ko: string, en: string) => (lang === 'ko' ? ko : en),
    }),
    [lang, onChangeLang]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within I18nProvider');
  }
  return ctx;
}

const PRESET_NAME_EN: Record<string, string> = {
  'none': 'No Preset',
  'preset-bold-title': 'White Bold + Shadow',
  'preset-crimson-badge': 'Crimson Badge Box',
  'preset-yellow-stroke': 'Yellow + Black Outline',
  'preset-neon-cyan': 'Neon Cyan Glow',
  'preset-gold-gradient': 'Gold Gradient',
  'preset-glass-dark': 'Dark Translucent Pill',
  'preset-coral-sunset': 'Sunset Gradient',
};

export function getPresetDisplayName(id: string, fallbackName: string, lang: Language): string {
  if (lang === 'ko') return fallbackName;
  return PRESET_NAME_EN[id] ?? fallbackName;
}

const PHOTO_PRESET_EN: Record<string, string> = {
  none: 'Original',
  vivid: 'Vivid',
  warm: 'Warm Film',
  cool: 'Cool Air',
  vintage: 'Vintage',
  cinema: 'Cinema',
  pastel: 'Soft Pastel',
  dramatic: 'Dramatic',
  mono: 'B&W Film',
};

export function getPhotoPresetName(id: string, fallbackName: string, lang: Language): string {
  if (lang === 'ko') return fallbackName;
  return PHOTO_PRESET_EN[id] ?? fallbackName;
}

const CLIPART_CATEGORY_EN: Record<string, string> = {
  '전체': 'All',
  '내 클립아트': 'My Clipart',
  '기본 아이콘': 'Basic Icons',
  '강조/장식': 'Accents & Decor',
  '채널 테마': 'Channel Themes',
  '배지/리본': 'Badges & Ribbons',
  '브랜드/IT': 'Brands & Tech',
  'SNS': 'Social Media',
  '포털': 'Portals',
  '캐릭터': 'Characters',
  '붓 스트로크': 'Brush Strokes',
  '이모지': 'Emojis',
};

const CLIPART_NAME_EN: Record<string, string> = {
  'ca-play': 'Play Button',
  'ca-bell': 'Notification Bell',
  'ca-heart': 'Like Heart',
  'ca-star': 'Accent Star',
  'ca-sparkle': 'Sparkle',
  'ca-verified': 'Verified Badge',
  'ca-fire': 'Fire Icon',
  'ca-crown': 'Crown',
  'ca-mic': 'Microphone',
  'ca-camera': 'Camera',
  'ca-gamepad': 'Gamepad',
  'ca-bolt': 'Lightning',
  'ca-pin': 'Location Pin',
  'ca-badge-live': 'LIVE Badge',
  'ca-badge-new': 'NEW Badge',
  'ca-badge-sub': 'Subscribe Badge',
};

export function getClipartCategoryLabel(cat: string, lang: Language): string {
  if (lang === 'ko') return cat;
  return CLIPART_CATEGORY_EN[cat] ?? cat;
}

export function getClipartNameLabel(id: string, fallbackName: string, lang: Language): string {
  if (lang === 'ko') return fallbackName;
  return CLIPART_NAME_EN[id] ?? fallbackName;
}

const GOOGLE_FONT_CAT_EN: Record<string, string> = {
  '고딕': 'Sans-Serif',
  '명조': 'Serif',
  '디스플레이': 'Display',
  '손글씨': 'Handwriting',
};

export function getFontCategoryLabel(cat: string, lang: Language): string {
  if (lang === 'ko') return cat === '캘리폰트' ? '캘리글꼴' : cat;
  const map: Record<string, string> = {
    ...GOOGLE_FONT_CAT_EN,
    '전체': 'All',
    '고딕체': 'Sans-Serif',
    '명조체': 'Serif',
    '손글씨체': 'Handwriting',
    '캘리폰트': 'Calligraphy',
    '캘리글꼴': 'Calligraphy',
    '붓글씨체': 'Brush',
    '장식체': 'Decorative',
    'Google Fonts (저장됨)': 'Google Fonts (Saved)',
    '제목/헤드라인': 'Headlines',
    '본문/고딕': 'Sans-Serif',
    '감성/명조': 'Serif',
    '손글씨/캘리': 'Handwriting',
    '장식/개성': 'Decorative',
    '기타': 'Other',
  };
  return map[cat] ?? cat;
}

const TEMPLATE_CATEGORY_EN: Record<string, string> = {
  '전체': 'All',
  '내 템플릿': 'My Templates',
  '테크 · IT': 'Tech & IT',
  '브이로그 · 일상': 'Vlog & Daily',
  '게임 · 라이브': 'Gaming & Live',
  '요리 · 레시피': 'Food & Recipes',
  '교육 · 강의': 'Education',
  '음악 · 오디오': 'Music & Audio',
  '여행 · 사진': 'Travel & Photo',
  '비즈니스 · 뉴스': 'Business & News',
  '반려동물 · 일상': 'Pets & Daily',
  '운동 · 피트니스': 'Fitness',
  '뷰티 · 패션': 'Beauty & Fashion',
  '엔터 · 예능': 'Entertainment',
  '키즈 · 육아': 'Kids & Parenting',
  '자동차 · 취미': 'Auto & Hobby',
};

const TEMPLATE_META_EN: Record<string, { name: string; description: string }> = {
  'tech-review': {
    name: 'Tech Split + Spec Card',
    description: 'Circuit grid backdrop, left-aligned title, right upload card',
  },
  'vlog-collage': {
    name: '3-Cut Polaroid Collage',
    description: 'Warm 3-frame photo collage with central editorial box',
  },
  'gaming-esports': {
    name: 'Esports Diagonal + Schedule',
    description: 'Bold diagonal stripes, neon title, 3-row stream schedule',
  },
  'cooking-plate': {
    name: 'Round Plate + Menu Card',
    description: 'Circular dish frame on left, warm recipe guide on right',
  },
  'education-pillars': {
    name: '3-Pillar Curriculum Board',
    description: 'Channel intro on left with 01/02/03 topic cards on right',
  },
  'music-vinyl': {
    name: 'Vinyl Record + Equalizer',
    description: 'LP disc graphic on left, waveform and track title on right',
  },
  'travel-editorial': {
    name: 'Cinematic Frame + Coords',
    description: 'Mountain silhouette backdrop with thin frame and GPS coords',
  },
  'business-exec': {
    name: 'Portrait Circle + CTA',
    description: 'Asymmetric brand tone, mission/CTA left, portrait frame right',
  },
  'korean-food-brush': {
    name: 'Traditional Food · Brush Seal',
    description: 'Hanji ink texture with red stamp and calligraphy accent',
  },
  'history-archive': {
    name: 'History Doc · Timeline',
    description: 'Vintage paper backdrop with timeline ruler and classic serif',
  },
  'pet-diary': {
    name: 'Pet Photo Diary',
    description: 'Pastel peach dots, paw icons, and playful rounded title',
  },
  'fitness-routine': {
    name: 'HIIT Fitness Routine',
    description: 'Dark steel with yellow diagonal stripe and bold display type',
  },
  'beauty-magazine': {
    name: 'Beauty & Fashion Split',
    description: 'Rose/ivory split with arch lookbook frame and serif type',
  },
  'camping-outdoor': {
    name: 'Wood Camping Silhouette',
    description: 'Forest green with campfire accents and rugged lettering',
  },
  'cafe-bakery': {
    name: 'Chalkboard Cafe Menu',
    description: 'Dark green chalkboard, dashed frame, coffee icon and title',
  },
  'book-essay': {
    name: 'Book Review Bookmark',
    description: 'Red bookmark ribbon from top with classic serif quote layout',
  },
  'comedy-pop': {
    name: 'Pop Art Comedy Talk',
    description: 'Vivid yellow/cobalt comic burst with punchy gothic title',
  },
  'dev-terminal': {
    name: 'Developer Terminal Desk',
    description: 'Dark code editor window frame with mint prompt accents',
  },
  'kids-storybook': {
    name: 'Storybook Kids Garland',
    description: 'Colorful top flag garland and soft cloud waves',
  },
  'auto-gauge': {
    name: 'Speed Gauge Mobility',
    description: 'Dark graphite with speedometer arc and bold title',
  },
  'tech-blueprint': {
    name: 'Hardware Blueprint',
    description: 'Cobalt grid drafting sheet with dimension lines',
  },
  'tech-ai-minimal': {
    name: 'White Tech · 3D Orb',
    description: 'Clean light silver backdrop with glowing orb on right',
  },
  'game-retro-arcade': {
    name: 'Retro Arcade Frame',
    description: 'Pixel grid, coin/heart UI bar, and neon yellow title',
  },
  'game-tactical-hud': {
    name: 'Tactical FPS HUD',
    description: 'Crosshair targeting ring, corner brackets, olive/orange',
  },
  'game-cozy-island': {
    name: 'Cozy Indie Game Diary',
    description: 'Mint/cream rounded card with star and cloud decor',
  },
  'music-acoustic-stage': {
    name: 'Acoustic Warm Stage',
    description: 'Amber spotlight backdrop with right-aligned serif title',
  },
  'music-cassette-lofi': {
    name: 'Cassette Lo-Fi Mix',
    description: 'SVG cassette tape on left with mix title on right',
  },
  'music-classic-hall': {
    name: 'Classic Piano Concert',
    description: 'Black and gold staff lines with elegant serif title',
  },
  'auto-ev-clean': {
    name: 'EV Minimal Future',
    description: 'Slate blue with charging pulse line and bold sans title',
  },
  'auto-classic-garage': {
    name: 'Classic Garage Emblem',
    description: 'Vintage leather brown and cream badge layout',
  },
  'auto-hobby-craft': {
    name: 'Model Kit Workbench',
    description: 'Cutting mat grid with circular build photo frame',
  },
  'cooking-midnight-bar': {
    name: 'Midnight Diner Neon',
    description: 'Dark charcoal with warm orange neon sign frame',
  },
  'edu-chalk-lecture': {
    name: 'Chalkboard Lecture',
    description: 'Deep green board with 3-point summary strip',
  },
  'travel-boarding-pass': {
    name: 'Boarding Pass Ticket',
    description: 'Cream ticket pass with perforated dashed divider',
  },
  'travel-photo-gallery': {
    name: 'Photo Gallery Frame',
    description: 'Matte charcoal with white-bordered gallery frame',
  },
  'biz-economy-ticker': {
    name: 'Economy News Chart',
    description: 'Deep navy backdrop with rising emerald trend line',
  },
  'biz-editorial-navy': {
    name: 'White & Navy Column',
    description: 'Clean left navy bar with authoritative serif title',
  },
  'biz-startup-orange': {
    name: 'Startup Growth Badge',
    description: 'Charcoal and orange accent card with bold typography',
  },
  'fit-running-track': {
    name: 'Running Track Lanes',
    description: 'Curved red track lines with high-speed typography',
  },
  'fit-yoga-calm': {
    name: 'Yoga & Pilates Warm',
    description: 'Terracotta/cream arch decor with calm serif title',
  },
  'fit-gym-neon': {
    name: 'Weight Training Mint',
    description: 'Diagonal gradient band with strong bold typography',
  },
  'ent-podcast-mic': {
    name: 'Podcast Radio Booth',
    description: 'Deep burgundy, ON AIR sign, and soundwave rings',
  },
  'ent-movie-cinema': {
    name: 'Movie Review Cinema',
    description: 'Theater red velvet tone with classic serif accents',
  },
  'ent-short-challenge': {
    name: 'Short-Form Neon Sticker',
    description: 'Vivid cyan/magenta split with dynamic typography',
  },
  'vlog-film-strip': {
    name: '35mm Film Strip Log',
    description: 'Black perforated film border with warm serif title',
  },
  'vlog-minimal-mono': {
    name: 'White Mono Minimal',
    description: 'Generous whitespace with crisp horizontal rules',
  },
  'vlog-pastel-sky': {
    name: 'Sky Diary Note',
    description: 'Sky-blue memo sheet with masking tape accents',
  },
  'pet-cat-midnight': {
    name: 'Cat Night Walk',
    description: 'Navy moon/stars graphic with rounded cream card',
  },
  'pet-dog-park': {
    name: 'Dog Picnic Card',
    description: 'Mint/green grassy hills with bone tag graphic',
  },
  'pet-photo-split': {
    name: 'Pet Frame Split',
    description: 'Warm yellow intro on left, rounded photo card on right',
  },
  'beauty-atelier-noir': {
    name: 'Chic Black Luxury',
    description: 'Matte black with champagne gold serif typography',
  },
  'beauty-skincare-sage': {
    name: 'Clean Skincare Sage',
    description: 'Botanical sage green/ivory with minimal serif style',
  },
  'beauty-street-look': {
    name: 'Street Lookbook Cover',
    description: 'Orange accent stripe with bold vertical layout',
  },
  'kids-crayon-note': {
    name: 'Crayon Sketchbook',
    description: 'Lined notebook background with colorful stickers',
  },
  'kids-parenting-warm': {
    name: 'Warm Parenting Notes',
    description: 'Peach/beige rounded split with soft friendly font',
  },
  'kids-bedtime-stars': {
    name: 'Bedtime Story Sky',
    description: 'Indigo night sky with stars and gentle title',
  },
  'tech-cyber-bento': {
    name: 'Cyber Bento Grid',
    description: 'Dark obsidian with neon lime/cyan bento spec cards',
  },
  'tech-apple-keynote': {
    name: 'Keynote Titanium Aurora',
    description: 'Minimal dark titanium backdrop with central aurora glow',
  },
  'tech-desk-setup': {
    name: 'Desk Setup · Warm Wood LED',
    description: 'Walnut brown and amber mood lamp with monitor illustration',
  },
  'tech-mobile-review': {
    name: 'Smartphone Glass Spec Card',
    description: 'Violet blue backdrop with dual smartphone silhouettes',
  },
  'game-cyberpunk-glitch': {
    name: 'Cyberpunk Glitch Neon',
    description: 'Acid yellow and magenta/cyan glitch bars with bold frame',
  },
  'game-rpg-fantasy': {
    name: 'Fantasy RPG Guild Crest',
    description: 'Royal navy with gold shield emblem and grand serif',
  },
  'game-vtuber-pop': {
    name: 'VTuber Pastel Holo Stage',
    description: 'Lavender/pink holographic stage with sparkles and pop card',
  },
  'game-speedrun-timer': {
    name: 'Speedrun Live Splits',
    description: 'Dark carbon with glowing emerald live split timer widget',
  },
  'music-synth-wave': {
    name: 'Synthwave Sunset Drive',
    description: '80s striped neon sun with magenta horizon line',
  },
  'music-studio-daw': {
    name: 'Producer DAW MIDI Studio',
    description: 'Dark studio with MIDI piano roll and audio track lanes',
  },
  'music-jazz-lounge': {
    name: 'Jazz Lounge Art Deco Gold',
    description: 'Deep emerald with Art Deco gold frame and classic serif',
  },
  'music-kpop-stage': {
    name: 'K-POP Hologram Showcase',
    description: 'Prism spotlight beams with silver/magenta concert title',
  },
  'auto-jdm-drift': {
    name: 'JDM Street Drift',
    description: 'Carbon black with crimson racing stripe and RPM redline',
  },
  'auto-camping-van': {
    name: 'Vanlife Overlanding Nomad',
    description: 'Desert sunset gradient with compass graphic and bold title',
  },
  'auto-camera-gear': {
    name: 'Camera & Lens Gear Review',
    description: 'Matte graphite with aperture ring SVG and exposure scale',
  },
  'auto-watch-collect': {
    name: 'High-End Watch Collector',
    description: 'British racing green with gold watch dial and serif type',
  },
  'vlog-city-night': {
    name: 'Seoul Citypop Neon Night',
    description: 'Twilight indigo sky with glowing city skyline silhouette',
  },
  'vlog-coffee-morning': {
    name: 'Morning Routine Sunlit Window',
    description: 'Warm linen cream with window light shadows and serif type',
  },
  'vlog-scrapbook-zine': {
    name: 'Scrapbook Collage Zine',
    description: 'Pastel sticky notes and tape layers with handwritten title',
  },
  'vlog-season-window': {
    name: 'Four Seasons Arch Window',
    description: 'Warm stone and terracotta split with arched window frame',
  },
  'pet-polaroid-wall': {
    name: 'Pet Polaroid Gallery',
    description: 'Butter cream backdrop with tilted polaroid photo frames',
  },
  'pet-cafe-badge': {
    name: 'Pet Bakery Mocha Emblem',
    description: 'Warm mocha tones with rounded ribbon emblem badge',
  },
  'pet-aquarium-calm': {
    name: 'Aquascape Calm Tank',
    description: 'Emerald underwater light rays with floating bubbles',
  },
  'pet-cat-editorial': {
    name: 'Cat Modern Editorial',
    description: 'Warm stone gray with stylized cat silhouette and serif',
  },
  'beauty-glossy-pink': {
    name: 'Glossy Lip Y2K Pink',
    description: 'Soft pink gradient with Y2K star sparkles and bold title',
  },
  'beauty-perfume-glass': {
    name: 'Niche Perfume Frosted Glass',
    description: 'Champagne beige backdrop with translucent glass card',
  },
  'beauty-color-palette': {
    name: 'Personal Color Swatch Board',
    description: 'Clean ivory backdrop with 5 cosmetic color swatch bars',
  },
  'beauty-runway-red': {
    name: 'Runway Crimson Editorial',
    description: 'Deep crimson backdrop with high-fashion serif typography',
  },
  'kids-space-rocket': {
    name: 'Space Rocket Playground',
    description: 'Starry navy sky with cute rocket and ringed planet SVG',
  },
  'kids-blocks-play': {
    name: 'Colorful Blocks World',
    description: 'Bright building blocks border with crisp white board',
  },
  'kids-nature-forest': {
    name: 'Forest Kindergarten Story',
    description: 'Pastel sky with pine trees and smiling sun illustration',
  },
  'kids-baby-album': {
    name: 'Pastel Baby Growth Album',
    description: 'Blush pink and ivory rounded frame with delicate border',
  },
  'cooking-ramen-izakaya': {
    name: 'Ramen Izakaya Noren Sign',
    description: 'Indigo noren curtain with red lantern and bold lettering',
  },
  'cooking-brunch-bistro': {
    name: 'Parisian Brunch Bistro',
    description: 'Cream and forest green classic bistro menu border',
  },
  'cooking-vegan-fresh': {
    name: 'Vegan Fresh Salad Bowl',
    description: 'Crisp botanical lime palette with citrus slice graphic',
  },
  'cooking-dessert-patisserie': {
    name: 'Patisserie Macaron Dessert',
    description: 'Pastel strawberry cream with elegant baking frame',
  },
  'edu-math-geometry': {
    name: 'Math Geometry Whiteboard',
    description: 'Dot-grid board with coordinate axis and sine curve SVG',
  },
  'edu-lang-flashcard': {
    name: 'Language Daily Flashcard',
    description: 'Navy and coral split with tilted vocabulary flashcard UI',
  },
  'edu-science-cosmos': {
    name: 'Science Cosmos Lab',
    description: 'Deep space backdrop with glowing orbital atom rings',
  },
  'edu-study-with-me': {
    name: 'Study With Me Pomodoro',
    description: 'Calm dark desk with 50:00 focus timer widget card',
  },
  'travel-passport-stamps': {
    name: 'Passport Stamps World Tour',
    description: 'Vintage kraft paper with circular passport stamps and route',
  },
  'travel-ocean-resort': {
    name: 'Ocean Blue Resort Vlog',
    description: 'Turquoise sea gradient with layered wave curves',
  },
  'travel-viewfinder-rec': {
    name: 'Camera Viewfinder 4K REC',
    description: 'Cinematic dark HUD with viewfinder brackets and REC timer',
  },
  'travel-train-window': {
    name: 'Golden Hour Train Window',
    description: 'Sunset gradient with rounded train window frame',
  },
  'biz-global-news': {
    name: 'Global Breaking News Desk',
    description: 'Broadcast navy with globe meridian grid and red badge',
  },
  'biz-realestate-arch': {
    name: 'Real Estate & Architecture',
    description: 'Warm concrete and bronze gold with building wireframe',
  },
  'biz-finance-wealth': {
    name: 'Finance & Wealth Dashboard',
    description: 'Obsidian black and gold with 3 investment pillar pills',
  },
  'biz-interview-talk': {
    name: 'Leader Interview Studio',
    description: 'Warm charcoal spotlight with quote accent and bold serif',
  },
  'fit-boxing-ring': {
    name: 'Boxing Fight Club',
    description: 'Dark steel with crimson diagonal stripes and impact type',
  },
  'fit-cycling-aero': {
    name: 'Aero Road Cycling',
    description: 'Electric cobalt with speed line and climb elevation graph',
  },
  'fit-diet-mealprep': {
    name: 'Clean Diet Macro Lab',
    description: 'Emerald and white split with macro donut chart SVG',
  },
  'fit-outdoor-hiking': {
    name: 'Mountain Hiking Topographic',
    description: 'Alpine green with contour map rings and elevation badge',
  },
  'ent-retro-tv': {
    name: 'Retro CRT Variety TV',
    description: 'Color bar backdrop with rounded vintage CRT TV frame',
  },
  'ent-mystery-thriller': {
    name: 'Mystery True Story Theater',
    description: 'Pitch black and crimson mist with suspenseful serif',
  },
  'ent-webtoon-comic': {
    name: 'Webtoon Comic Bubble',
    description: 'Halftone blue dots with bold comic speech box frame',
  },
  'ent-award-show': {
    name: 'Red Carpet Star Magazine',
    description: 'Glamorous black and gold spotlight rays with luxury serif',
  },
};

export function getTemplateCategoryLabel(cat: string, lang: Language): string {
  if (lang === 'ko') return cat;
  return TEMPLATE_CATEGORY_EN[cat] ?? cat;
}

export function getTemplateNameLabel(id: string, fallback: string, lang: Language): string {
  if (lang === 'ko') return fallback;
  return TEMPLATE_META_EN[id]?.name ?? fallback;
}

export function getTemplateDescLabel(id: string, fallback: string, lang: Language): string {
  if (lang === 'ko') return fallback;
  return TEMPLATE_META_EN[id]?.description ?? fallback;
}

export function translateBackendMessage(msg: string, lang: Language): string {
  if (lang === 'ko') return msg;
  if (msg.includes('브라우저 미리보기')) {
    return 'Browser preview: using smart color/brush background removal';
  }
  if (msg.includes('Apple Vision') && msg.includes('사용')) {
    return 'Using on-device Apple Vision subject isolation.';
  }
  return msg;
}
