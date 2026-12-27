export interface ArrowStampDef {
  id: string;
  nameKo: string;
  nameEn: string;
  paths: string[];
  circle?: { cx: number; cy: number; r: number };
  rect?: { x: number; y: number; width: number; height: number; rx?: number };
}

/**
 * Arrow stamp icons based on Lucide icons (https://lucide.dev/icons/?search=arrow)
 * All paths use a 24x24 viewBox with stroke rendering.
 */
export const ARROW_STAMPS: ArrowStampDef[] = [
  { id: 'arrow-right', nameKo: '오른쪽', nameEn: 'Right', paths: ['M5 12h14', 'm12 5 7 7-7 7'] },
  { id: 'arrow-left', nameKo: '왼쪽', nameEn: 'Left', paths: ['m12 19-7-7 7-7', 'M19 12H5'] },
  { id: 'arrow-up', nameKo: '위', nameEn: 'Up', paths: ['m5 12 7-7 7 7', 'M12 19V5'] },
  { id: 'arrow-down', nameKo: '아래', nameEn: 'Down', paths: ['M12 5v14', 'm19 12-7 7-7-7'] },
  { id: 'arrow-up-right', nameKo: '오른쪽 위', nameEn: 'Up Right', paths: ['M7 7h10v10', 'M7 17 17 7'] },

  { id: 'arrow-up-left', nameKo: '왼쪽 위', nameEn: 'Up Left', paths: ['M17 17 7 7', 'M7 17V7h10'] },
  { id: 'arrow-down-right', nameKo: '오른쪽 아래', nameEn: 'Down Right', paths: ['m7 7 10 10', 'M17 7v10H7'] },
  { id: 'arrow-down-left', nameKo: '왼쪽 아래', nameEn: 'Down Left', paths: ['M17 7 7 17', 'M17 17H7V7'] },
  { id: 'move-right', nameKo: '긴 오른쪽', nameEn: 'Move Right', paths: ['M18 8L22 12L18 16', 'M2 12H22'] },
  { id: 'move-left', nameKo: '긴 왼쪽', nameEn: 'Move Left', paths: ['M6 8L2 12L6 16', 'M2 12H22'] },

  { id: 'move-up', nameKo: '긴 위', nameEn: 'Move Up', paths: ['M8 6L12 2L16 6', 'M12 2V22'] },
  { id: 'move-down', nameKo: '긴 아래', nameEn: 'Move Down', paths: ['M8 18L12 22L16 18', 'M12 2V22'] },
  { id: 'arrow-left-right', nameKo: '좌우 양방향', nameEn: 'Left-Right', paths: ['M8 3 4 7l4 4', 'M4 7h16', 'm16 21 4-4-4-4', 'M20 17H4'] },
  { id: 'arrow-up-down', nameKo: '상하 양방향', nameEn: 'Up-Down', paths: ['m21 16-4 4-4-4', 'M17 20V4', 'm3 8 4-4 4 4', 'M7 4v16'] },
  { id: 'arrow-big-right', nameKo: '굵은 오른쪽', nameEn: 'Big Right', paths: ['M6 9h6V5l7 7-7 7v-4H6V9z'] },

  { id: 'arrow-big-left', nameKo: '굵은 왼쪽', nameEn: 'Big Left', paths: ['M18 15h-6v4l-7-7 7-7v4h6v6z'] },
  { id: 'arrow-big-up', nameKo: '굵은 위', nameEn: 'Big Up', paths: ['M9 18v-6H5l7-7 7 7h-4v6H9z'] },
  { id: 'arrow-big-down', nameKo: '굵은 아래', nameEn: 'Big Down', paths: ['M15 6v6h4l-7 7-7-7h4V6h6z'] },
  { id: 'corner-down-right', nameKo: '꺾임 오른쪽 아래', nameEn: 'Corner Down Right', paths: ['m15 10 5 5-5 5', 'M4 4v7a4 4 0 0 0 4 4h12'] },
  { id: 'corner-up-right', nameKo: '꺾임 오른쪽 위', nameEn: 'Corner Up Right', paths: ['m15 14 5-5-5-5', 'M4 20v-7a4 4 0 0 1 4-4h12'] },

  { id: 'circle-arrow-right', nameKo: '원형 오른쪽', nameEn: 'Circle Right', circle: { cx: 12, cy: 12, r: 10 }, paths: ['M8 12h8', 'm12 16 4-4-4-4'] },
  { id: 'circle-arrow-left', nameKo: '원형 왼쪽', nameEn: 'Circle Left', circle: { cx: 12, cy: 12, r: 10 }, paths: ['M16 12H8', 'm12 8-4 4 4 4'] },
  { id: 'circle-arrow-up', nameKo: '원형 위', nameEn: 'Circle Up', circle: { cx: 12, cy: 12, r: 10 }, paths: ['m16 12-4-4-4 4', 'M12 16V8'] },
  { id: 'circle-arrow-down', nameKo: '원형 아래', nameEn: 'Circle Down', circle: { cx: 12, cy: 12, r: 10 }, paths: ['M12 8v8', 'm8 12 4 4 4-4'] },
  { id: 'redo-2', nameKo: '곡선 오른쪽', nameEn: 'Curved Right', paths: ['m15 14 5-5-5-5', 'M20 9H9.5A5.5 5.5 0 0 0 4 14.5A5.5 5.5 0 0 0 9.5 20H13'] },

  { id: 'undo-2', nameKo: '곡선 왼쪽', nameEn: 'Curved Left', paths: ['M9 14 4 9l5-5', 'M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11'] },
  { id: 'square-arrow-right', nameKo: '사각 오른쪽', nameEn: 'Square Right', rect: { x: 3, y: 3, width: 18, height: 18, rx: 2 }, paths: ['M8 12h8', 'm12 16 4-4-4-4'] },
  { id: 'square-arrow-left', nameKo: '사각 왼쪽', nameEn: 'Square Left', rect: { x: 3, y: 3, width: 18, height: 18, rx: 2 }, paths: ['m12 8-4 4 4 4', 'M16 12H8'] },
  { id: 'chevrons-right', nameKo: '이중 꺾쇠 오른쪽', nameEn: 'Chevrons Right', paths: ['m6 17 5-5-5-5', 'm13 17 5-5-5-5'] },
  { id: 'chevrons-left', nameKo: '이중 꺾쇠 왼쪽', nameEn: 'Chevrons Left', paths: ['m11 17-5-5 5-5', 'm18 17-5-5 5-5'] },
];

export function getArrowStampDef(id?: string): ArrowStampDef {
  return ARROW_STAMPS.find((s) => s.id === id) ?? ARROW_STAMPS[0];
}
