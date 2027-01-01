import {
  LUDO_HOME_GRID_COORDS,
  LUDO_STABLE_SLOTS,
  LUDO_TRACK_GRID_COORDS,
} from '@/lib/minigame/ludo/themes';
import {
  LUDO_TRACK_LENGTH,
  type LudoHorseState,
} from '@/lib/minigame/ludo/types';

export type Ludo2DStageMode = '2d' | '2.5d';

export interface LudoProjectedPoint {
  x: number;
  y: number;
  scale: number; // local pixels per grid cell (horizontal)
  depthScale: number; // 0.77..1.0 in 2.5d, 1.0 in 2d
}

export interface Ludo2DBoardMetrics {
  size: number;
  pad: number;
  innerSize: number;
  cell: number;
  ox: number;
  oy: number;
}

const PERSP_TOP_RATIO = 0.77; // Exact homography ratio topWidth / bottomWidth

export function getLudo2DBoardMetrics(
  width: number,
  height: number,
): Ludo2DBoardMetrics {
  const size = Math.min(width, height);
  const pad = Math.max(10, size * 0.032);
  const innerSize = size - pad * 2;
  const cell = innerSize / 15;
  const ox = (width - innerSize) / 2;
  const oy = (height - innerSize) / 2;
  return { size, pad, innerSize, cell, ox, oy };
}

function get25DLayout(width: number, height: number) {
  const size = Math.min(width, height);
  const cx = width * 0.5;
  const botWidth = size * 0.905;
  const topY = (height - size) * 0.5 + size * 0.135;
  const botY = (height - size) * 0.5 + size * 0.855;
  const plinthThickness = Math.max(12, size * 0.044);
  return { size, cx, botWidth, topY, botY, plinthThickness };
}

/**
 * Exact homographic projection from board grid space [0..15] x [0..15]
 * into canvas pixel space for both flat 2D and Studio 2.5D tilted views.
 */
export function projectLudoGrid(
  gx: number,
  gy: number,
  width: number,
  height: number,
  mode: Ludo2DStageMode,
): LudoProjectedPoint {
  if (mode === '2d') {
    const { cell, ox, oy } = getLudo2DBoardMetrics(width, height);
    return {
      x: ox + gx * cell,
      y: oy + gy * cell,
      scale: cell,
      depthScale: 1,
    };
  }

  const { cx, botWidth, topY, botY } = get25DLayout(width, height);
  const u = gx / 15;
  const v = gy / 15;
  const r = PERSP_TOP_RATIO;
  const denom = Math.max(0.18, 1 - (1 - r) * v);
  const yFrac = (v * r) / denom;
  const wScale = r / denom;

  const x = cx + (u - 0.5) * botWidth * wScale;
  const y = topY + yFrac * (botY - topY);
  const scale = (botWidth * wScale) / 15;

  return { x, y, scale, depthScale: wScale };
}

/**
 * Exact closed-form inverse of `projectLudoGrid` so pointer hover & clicks
 * align cleanly to tiles, stables, and beacons in both 2D and 2.5D modes.
 */
export function unprojectLudoPoint(
  px: number,
  py: number,
  width: number,
  height: number,
  mode: Ludo2DStageMode,
): { gx: number; gy: number } {
  if (mode === '2d') {
    const { cell, ox, oy } = getLudo2DBoardMetrics(width, height);
    return {
      gx: (px - ox) / cell,
      gy: (py - oy) / cell,
    };
  }

  const { cx, botWidth, topY, botY } = get25DLayout(width, height);
  const r = PERSP_TOP_RATIO;
  const yFrac = (py - topY) / Math.max(1, botY - topY);
  const wScale = Math.max(0.2, r + (1 - r) * yFrac);
  const u = 0.5 + (px - cx) / Math.max(1, botWidth * wScale);
  const v = yFrac / wScale;

  return {
    gx: u * 15,
    gy: v * 15,
  };
}

export function getLudo25DPlinthThickness(width: number, height: number): number {
  return get25DLayout(width, height).plinthThickness;
}

export function getHorseBaseGridCenter(horse: LudoHorseState): {
  x: number;
  y: number;
} {
  if (horse.location === 'stable') {
    const slot = LUDO_STABLE_SLOTS[horse.color][horse.horseIndex % 4];
    return { x: slot.col + 0.5, y: slot.row + 0.5 };
  }
  if (horse.location === 'home') {
    const idx = Math.max(0, Math.min(5, horse.homeRank - 1));
    const c = LUDO_HOME_GRID_COORDS[horse.color][idx];
    return { x: c.col + 0.5, y: c.row + 0.5 };
  }
  const idx =
    ((horse.trackPos % LUDO_TRACK_LENGTH) + LUDO_TRACK_LENGTH) %
    LUDO_TRACK_LENGTH;
  const c = LUDO_TRACK_GRID_COORDS[idx];
  return { x: c.col + 0.5, y: c.row + 0.5 };
}

/**
 * Computes natural horizontal facing (+1 right, -1 left) so sculpted horses
 * gallop forward along the CCW outer track or face proudly toward the center.
 */
export function computeHorseFacingX(horse: LudoHorseState): 1 | -1 {
  if (horse.location === 'stable') {
    return horse.color === 'red' || horse.color === 'green' ? -1 : 1;
  }
  if (horse.location === 'home') {
    if (horse.color === 'red') return -1;
    if (horse.color === 'yellow') return 1;
    return horse.color === 'blue' ? 1 : -1;
  }
  const curIdx =
    ((horse.trackPos % LUDO_TRACK_LENGTH) + LUDO_TRACK_LENGTH) %
    LUDO_TRACK_LENGTH;
  const nextIdx = (curIdx + 1) % LUDO_TRACK_LENGTH;
  const cur = LUDO_TRACK_GRID_COORDS[curIdx];
  const nxt = LUDO_TRACK_GRID_COORDS[nextIdx];
  const dx = nxt.col - cur.col;
  if (dx !== 0) return dx > 0 ? 1 : -1;
  // On vertical arms, face toward the center column (col 7)
  return cur.col >= 7 ? -1 : 1;
}
