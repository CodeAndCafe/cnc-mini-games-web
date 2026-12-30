import type {
  LudoBoardThemeId,
  LudoColor,
  LudoMode,
} from '@/lib/minigame/ludo/types';

export interface LudoGridCoord {
  col: number; // 0..14
  row: number; // 0..14
}

export interface LudoColorPalette {
  id: LudoColor;
  nameVi: string;
  shortVi: string;
  primary: string;
  light: string;
  dark: string;
  glow: string;
  paddockBg: string;
  paddockBorder: string;
  stairFill: string;
  stairText: string;
}

export const LUDO_COLOR_PALETTES: Record<LudoColor, LudoColorPalette> = {
  red: {
    id: 'red',
    nameVi: 'Đỏ Chiến Mã',
    shortVi: 'Đỏ',
    primary: '#dc2626',
    light: '#f87171',
    dark: '#7f1d1d',
    glow: 'rgba(239, 68, 68, 0.55)',
    paddockBg: '#450a0a',
    paddockBorder: '#f87171',
    stairFill: '#ef4444',
    stairText: '#fef2f2',
  },
  yellow: {
    id: 'yellow',
    nameVi: 'Vàng Hoàng Kim',
    shortVi: 'Vàng',
    primary: '#eab308',
    light: '#fde047',
    dark: '#854d0e',
    glow: 'rgba(250, 204, 21, 0.6)',
    paddockBg: '#422006',
    paddockBorder: '#facc15',
    stairFill: '#eab308',
    stairText: '#1c1917',
  },
  green: {
    id: 'green',
    nameVi: 'Xanh Ngọc Bích',
    shortVi: 'Lục',
    primary: '#16a34a',
    light: '#4ade80',
    dark: '#14532d',
    glow: 'rgba(34, 197, 94, 0.55)',
    paddockBg: '#052e16',
    paddockBorder: '#4ade80',
    stairFill: '#22c55e',
    stairText: '#f0fdf4',
  },
  blue: {
    id: 'blue',
    nameVi: 'Xanh Đại Dương',
    shortVi: 'Lam',
    primary: '#2563eb',
    light: '#60a5fa',
    dark: '#1e3a8a',
    glow: 'rgba(59, 130, 246, 0.55)',
    paddockBg: '#172554',
    paddockBorder: '#60a5fa',
    stairFill: '#3b82f6',
    stairText: '#eff6ff',
  },
};

export interface LudoBoardThemeSpec {
  id: LudoBoardThemeId;
  nameVi: string;
  subtitleVi: string;
  frameOuter: string;
  frameInner: string;
  frameAccent: string;
  boardBg: string;
  tileLight: string;
  tileAlt: string;
  tileBorder: string;
  centerBg: string;
  centerRing: string;
  safeTileBg: string;
  boostTileBg: string;
  luckyTileBg: string;
  diceBody: string;
  diceSide: string;
  dicePip: string;
  diceOnePip: string;
  swatchHex: string;
}

export const LUDO_BOARD_THEMES: Record<LudoBoardThemeId, LudoBoardThemeSpec> = {
  royal_wood: {
    id: 'royal_wood',
    nameVi: 'Gỗ Hoàng Gia',
    subtitleVi: 'Bàn gỗ gụ khảm vàng cổ điển Việt Nam',
    frameOuter: '#3b1d0a',
    frameInner: '#5c2d12',
    frameAccent: '#fbbf24',
    boardBg: '#271408',
    tileLight: '#fef3c7',
    tileAlt: '#fde68a',
    tileBorder: '#b45309',
    centerBg: '#1c1917',
    centerRing: '#d97706',
    safeTileBg: '#fef08a',
    boostTileBg: '#bae6fd',
    luckyTileBg: '#f5d0fe',
    diceBody: '#fffbeb',
    diceSide: '#e7d5b0',
    dicePip: '#1e293b',
    diceOnePip: '#dc2626',
    swatchHex: '#b45309',
  },
  jade_cafe: {
    id: 'jade_cafe',
    nameVi: 'Ngọc Bích Cà Phê',
    subtitleVi: 'Nỉ xanh ngọc thanh lịch phong cách Code & Cafe',
    frameOuter: '#062c22',
    frameInner: '#0d4a3a',
    frameAccent: '#34d399',
    boardBg: '#041f18',
    tileLight: '#ecfdf5',
    tileAlt: '#d1fae5',
    tileBorder: '#059669',
    centerBg: '#022c22',
    centerRing: '#10b981',
    safeTileBg: '#fef08a',
    boostTileBg: '#cffafe',
    luckyTileBg: '#e9d5ff',
    diceBody: '#f8fafc',
    diceSide: '#cbd5e1',
    dicePip: '#0f172a',
    diceOnePip: '#e11d48',
    swatchHex: '#059669',
  },
  sakura_festival: {
    id: 'sakura_festival',
    nameVi: 'Lễ Hội Anh Đào',
    subtitleVi: 'Tông sơn mài trầm ấm điểm cánh hoa xuân',
    frameOuter: '#4c0519',
    frameInner: '#831843',
    frameAccent: '#fda4af',
    boardBg: '#2d0613',
    tileLight: '#fff1f2',
    tileAlt: '#ffe4e6',
    tileBorder: '#e11d48',
    centerBg: '#3b0724',
    centerRing: '#fb7185',
    safeTileBg: '#fef9c3',
    boostTileBg: '#e0f2fe',
    luckyTileBg: '#f3e8ff',
    diceBody: '#fff5f7',
    diceSide: '#fbcfe8',
    dicePip: '#4c0519',
    diceOnePip: '#be123c',
    swatchHex: '#db2777',
  },
  neon_arcade: {
    id: 'neon_arcade',
    nameVi: 'Đấu Trường Neon',
    subtitleVi: 'Ánh sáng Cyberpunk rực rỡ tương phản cao',
    frameOuter: '#090d1f',
    frameInner: '#1e1b4b',
    frameAccent: '#38bdf8',
    boardBg: '#060914',
    tileLight: '#1e293b',
    tileAlt: '#0f172a',
    tileBorder: '#475569',
    centerBg: '#020617',
    centerRing: '#a855f7',
    safeTileBg: '#422006',
    boostTileBg: '#083344',
    luckyTileBg: '#3b0764',
    diceBody: '#f8fafc',
    diceSide: '#94a3b8',
    dicePip: '#0f172a',
    diceOnePip: '#f43f5e',
    swatchHex: '#7c3aed',
  },
};

export const LUDO_THEME_LIST: readonly LudoBoardThemeSpec[] = [
  LUDO_BOARD_THEMES.royal_wood,
  LUDO_BOARD_THEMES.jade_cafe,
  LUDO_BOARD_THEMES.sakura_festival,
  LUDO_BOARD_THEMES.neon_arcade,
];

export interface LudoModeSpec {
  id: LudoMode;
  nameVi: string;
  badgeVi: string;
  descVi: string;
}

export const LUDO_MODE_LIST: readonly LudoModeSpec[] = [
  {
    id: 'classic_vn',
    nameVi: 'Cổ Điển Việt Nam (2 Xúc Xắc)',
    badgeVi: '2 Xúc Xắc',
    descVi:
      'Ra chuồng & đổ tiếp chỉ khi tung Đôi hoặc 1-6, cản ngựa trên đường chạy, đá chính xác bằng 1 viên xúc xắc, dừng đúng cửa chuồng và leo từng bậc 1..6 khóa vương miện 6 -> 5 -> 4 -> 3.',
  },
  {
    id: 'turbo_arcade',
    nameVi: 'Siêu Tốc Arcade (1 Xúc Xắc)',
    badgeVi: 'Boost & Bí Ẩn',
    descVi:
      'Ra chuồng nhanh bằng 1 hoặc 6, kích hoạt Ô Tăng Tốc (+3 bước) và Ô Bí Ẩn (Khiên bảo vệ, +1 Lượt, +2 bước, Jackpot), giữ chuẩn luật cản ngựa và leo chuồng từng bậc!',
  },
];

export const LUDO_EMOTES: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'gg', label: 'Đỉnh quá!' },
  { id: 'kick', label: 'Đá bay nhé!' },
  { id: 'lucky', label: 'Cầu 1-6!' },
  { id: 'oops', label: 'Úi chà!' },
  { id: 'crown', label: 'Về đích thôi!' },
];

/**
 * Canonical Vietnamese Counter-Clockwise (CCW) 56-cell outer perimeter
 * coordinates on a 15x15 cross grid (col 0..14 left->right, row 0..14 top->bottom):
 * - Red (0..13): starts (col 14, row 6) -> left -> up -> Blue gate (col 7, row 0)
 * - Blue (14..27): starts (col 6, row 0) -> down -> left -> Yellow gate (col 0, row 7)
 * - Yellow (28..41): starts (col 0, row 8) -> right -> down -> Green gate (col 7, row 14)
 * - Green (42..55): starts (col 8, row 14) -> up -> right -> Red gate (col 14, row 7)
 */
export const LUDO_TRACK_GRID_COORDS: readonly LudoGridCoord[] = [
  // 0..13 (Red arm -> Blue entry gate at 13)
  { col: 14, row: 6 },
  { col: 13, row: 6 },
  { col: 12, row: 6 },
  { col: 11, row: 6 },
  { col: 10, row: 6 },
  { col: 9, row: 6 },
  { col: 8, row: 6 },
  { col: 8, row: 5 },
  { col: 8, row: 4 },
  { col: 8, row: 3 },
  { col: 8, row: 2 },
  { col: 8, row: 1 },
  { col: 8, row: 0 },
  { col: 7, row: 0 },
  // 14..27 (Blue arm -> Yellow entry gate at 27)
  { col: 6, row: 0 },
  { col: 6, row: 1 },
  { col: 6, row: 2 },
  { col: 6, row: 3 },
  { col: 6, row: 4 },
  { col: 6, row: 5 },
  { col: 6, row: 6 },
  { col: 5, row: 6 },
  { col: 4, row: 6 },
  { col: 3, row: 6 },
  { col: 2, row: 6 },
  { col: 1, row: 6 },
  { col: 0, row: 6 },
  { col: 0, row: 7 },
  // 28..41 (Yellow arm -> Green entry gate at 41)
  { col: 0, row: 8 },
  { col: 1, row: 8 },
  { col: 2, row: 8 },
  { col: 3, row: 8 },
  { col: 4, row: 8 },
  { col: 5, row: 8 },
  { col: 6, row: 8 },
  { col: 6, row: 9 },
  { col: 6, row: 10 },
  { col: 6, row: 11 },
  { col: 6, row: 12 },
  { col: 6, row: 13 },
  { col: 6, row: 14 },
  { col: 7, row: 14 },
  // 42..55 (Green arm -> Red entry gate at 55)
  { col: 8, row: 14 },
  { col: 8, row: 13 },
  { col: 8, row: 12 },
  { col: 8, row: 11 },
  { col: 8, row: 10 },
  { col: 8, row: 9 },
  { col: 8, row: 8 },
  { col: 9, row: 8 },
  { col: 10, row: 8 },
  { col: 11, row: 8 },
  { col: 12, row: 8 },
  { col: 13, row: 8 },
  { col: 14, row: 8 },
  { col: 14, row: 7 },
];

/**
 * Quadrant pip color for each of the 56 outer track circles, matching the
 * canonical Vietnamese Co Ca Ngua board (14 circles per color):
 * Red: {55, 0..12}, Blue: {13..26}, Yellow: {27..40}, Green: {41..54}.
 */
export function getTrackQuadrantColor(trackIndex: number): LudoColor {
  const idx = ((trackIndex % 56) + 56) % 56;
  if (idx === 55 || idx <= 12) return 'red';
  if (idx <= 26) return 'blue';
  if (idx <= 40) return 'yellow';
  return 'green';
}

/**
 * 6 Home Stairway coordinates per color (index 0 = rank 1, index 5 = rank 6 nearest center (7,7)).
 */
export const LUDO_HOME_GRID_COORDS: Record<LudoColor, readonly LudoGridCoord[]> =
  {
    red: [
      { col: 13, row: 7 },
      { col: 12, row: 7 },
      { col: 11, row: 7 },
      { col: 10, row: 7 },
      { col: 9, row: 7 },
      { col: 8, row: 7 },
    ],
    blue: [
      { col: 7, row: 1 },
      { col: 7, row: 2 },
      { col: 7, row: 3 },
      { col: 7, row: 4 },
      { col: 7, row: 5 },
      { col: 7, row: 6 },
    ],
    yellow: [
      { col: 1, row: 7 },
      { col: 2, row: 7 },
      { col: 3, row: 7 },
      { col: 4, row: 7 },
      { col: 5, row: 7 },
      { col: 6, row: 7 },
    ],
    green: [
      { col: 7, row: 13 },
      { col: 7, row: 12 },
      { col: 7, row: 11 },
      { col: 7, row: 10 },
      { col: 7, row: 9 },
      { col: 7, row: 8 },
    ],
  };

/**
 * 4 horse slot positions (fractional grid coordinates) centered symmetrically
 * inside each 6x6 circular corner paddock (Blue TL, Yellow BL, Green BR, Red TR).
 */
export const LUDO_STABLE_SLOTS: Record<LudoColor, readonly LudoGridCoord[]> = {
  blue: [
    { col: 1.5, row: 1.75 },
    { col: 3.5, row: 1.75 },
    { col: 1.5, row: 3.65 },
    { col: 3.5, row: 3.65 },
  ],
  yellow: [
    { col: 1.5, row: 10.75 },
    { col: 3.5, row: 10.75 },
    { col: 1.5, row: 12.65 },
    { col: 3.5, row: 12.65 },
  ],
  green: [
    { col: 10.5, row: 10.75 },
    { col: 12.5, row: 10.75 },
    { col: 10.5, row: 12.65 },
    { col: 12.5, row: 12.65 },
  ],
  red: [
    { col: 10.5, row: 1.75 },
    { col: 12.5, row: 1.75 },
    { col: 10.5, row: 3.65 },
    { col: 12.5, row: 3.65 },
  ],
};

export const LUDO_PADDOCK_BOUNDS: Record<
  LudoColor,
  { col: number; row: number; size: number }
> = {
  blue: { col: 0, row: 0, size: 6 },
  yellow: { col: 0, row: 9, size: 6 },
  green: { col: 9, row: 9, size: 6 },
  red: { col: 9, row: 0, size: 6 },
};
