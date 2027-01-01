import type { Ray3D, Vec3 } from '@/lib/about/math3d';
import {
  LUDO_HOME_GRID_COORDS,
  LUDO_STABLE_SLOTS,
  LUDO_TRACK_GRID_COORDS,
} from '@/lib/minigame/ludo/themes';
import {
  LUDO_TRACK_LENGTH,
  type LudoBoardThemeId,
  type LudoColor,
  type LudoGameState,
  type LudoHorseState,
} from '@/lib/minigame/ludo/types';

import { stepToGridCenter } from '@/components/minigame/ludo/LudoAnimations';
import type { LudoBoardHitResult } from '@/components/minigame/ludo/LudoBoardRenderer';

/* ============================================================================
 * World Space Constants (15x15 Grid centered at world origin [0, 0, 0])
 * ========================================================================== */

export const LUDO_CELL_WORLD = 0.7;
export const LUDO_BOARD_WORLD_SIZE = 15 * LUDO_CELL_WORLD; // 10.5
export const LUDO_BOARD_HALF_WORLD = LUDO_BOARD_WORLD_SIZE * 0.5; // 5.25
export const LUDO_PLINTH_HALF_WORLD = 5.84;
export const LUDO_PLINTH_DEPTH_WORLD = 0.58;
export const LUDO_CENTER_RING_RADIUS = 0.62;
export const LUDO_DIE_HALF_WORLD = 0.25;

export const LUDO_3D_DEFAULT_YAW = 0.0;
export const LUDO_3D_DEFAULT_PITCH = 0.92; // ~52.7 deg balanced tactile collector angle
export const LUDO_3D_DEFAULT_DIST = 20.6;
export const LUDO_3D_DEFAULT_FOCUS_Z = 0.08;
export const LUDO_3D_MIN_PITCH = (24 * Math.PI) / 180;
export const LUDO_3D_MAX_PITCH = (76 * Math.PI) / 180;
export const LUDO_3D_MIN_DIST = 9.2;
export const LUDO_3D_MAX_DIST = 26.5;

export interface Ludo3DThemeMaterial {
  woodTop: Vec3;
  woodSide: Vec3;
  woodDeep: Vec3;
  brassBright: Vec3;
  brassMid: Vec3;
  rimTint: Vec3;
  bgTint: Vec3;
}

export const LUDO_3D_THEME_MATERIALS: Record<
  LudoBoardThemeId,
  Ludo3DThemeMaterial
> = {
  royal_wood: {
    woodTop: [0.38, 0.17, 0.08],
    woodSide: [0.25, 0.1, 0.045],
    woodDeep: [0.14, 0.055, 0.024],
    brassBright: [0.98, 0.86, 0.46],
    brassMid: [0.85, 0.68, 0.22],
    rimTint: [0.95, 0.78, 0.4],
    bgTint: [0.09, 0.06, 0.05],
  },
  jade_cafe: {
    woodTop: [0.06, 0.28, 0.22],
    woodSide: [0.04, 0.18, 0.14],
    woodDeep: [0.02, 0.1, 0.08],
    brassBright: [0.58, 0.94, 0.78],
    brassMid: [0.2, 0.74, 0.56],
    rimTint: [0.34, 0.88, 0.68],
    bgTint: [0.03, 0.09, 0.08],
  },
  sakura_festival: {
    woodTop: [0.46, 0.09, 0.24],
    woodSide: [0.32, 0.05, 0.16],
    woodDeep: [0.18, 0.02, 0.08],
    brassBright: [1.0, 0.82, 0.86],
    brassMid: [0.92, 0.54, 0.64],
    rimTint: [0.98, 0.66, 0.74],
    bgTint: [0.11, 0.04, 0.08],
  },
  neon_arcade: {
    woodTop: [0.1, 0.11, 0.28],
    woodSide: [0.06, 0.07, 0.19],
    woodDeep: [0.03, 0.04, 0.11],
    brassBright: [0.48, 0.88, 1.0],
    brassMid: [0.22, 0.68, 0.94],
    rimTint: [0.52, 0.76, 1.0],
    bgTint: [0.03, 0.05, 0.11],
  },
};

export function hexToRgb01(hex: string): Vec3 {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) / 255,
      parseInt(clean[1] + clean[1], 16) / 255,
      parseInt(clean[2] + clean[2], 16) / 255,
    ];
  }
  if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return [r / 255, g / 255, b / 255];
    }
  }
  return [0.85, 0.68, 0.22];
}

export function gridToWorldXZ(gx: number, gy: number): [number, number] {
  return [
    (gx - 7.5) * LUDO_CELL_WORLD,
    (gy - 7.5) * LUDO_CELL_WORLD,
  ];
}

export function worldXZToGrid(x: number, z: number): { gx: number; gy: number } {
  return {
    gx: x / LUDO_CELL_WORLD + 7.5,
    gy: z / LUDO_CELL_WORLD + 7.5,
  };
}

/**
 * Ascending physical elevation for the 6 stepped 3D Home Staircase tiles (1..6).
 */
export function getHomeStairTopY(rank: number): number {
  const clamped = Math.max(0, Math.min(6, Math.round(rank)));
  return clamped * 0.044;
}

export function getHorseWorldBase(horse: LudoHorseState): Vec3 {
  if (horse.location === 'stable') {
    const slot = LUDO_STABLE_SLOTS[horse.color][horse.horseIndex % 4];
    const [wx, wz] = gridToWorldXZ(slot.col + 0.5, slot.row + 0.5);
    return [wx, 0.006, wz];
  }
  if (horse.location === 'home') {
    const idx = Math.max(0, Math.min(5, horse.homeRank - 1));
    const c = LUDO_HOME_GRID_COORDS[horse.color][idx];
    const [wx, wz] = gridToWorldXZ(c.col + 0.5, c.row + 0.5);
    return [wx, getHomeStairTopY(horse.homeRank) + 0.006, wz];
  }
  const idx =
    ((horse.trackPos % LUDO_TRACK_LENGTH) + LUDO_TRACK_LENGTH) %
    LUDO_TRACK_LENGTH;
  const c = LUDO_TRACK_GRID_COORDS[idx];
  const [wx, wz] = gridToWorldXZ(c.col + 0.5, c.row + 0.5);
  return [wx, 0.006, wz];
}

/**
 * Computes Y-axis yaw (radians, +Z local forward) so every 3D Horse Knight
 * faces along its CCW gallop direction on the track, inward on Home Stairs,
 * and diagonally toward the courtyard from its corner stable.
 */
export function computeHorseFacingYaw3D(horse: LudoHorseState): number {
  if (horse.location === 'stable') {
    const [wx, , wz] = getHorseWorldBase(horse);
    return Math.atan2(-wx, -wz);
  }
  if (horse.location === 'home') {
    if (horse.color === 'red') return -Math.PI * 0.5;
    if (horse.color === 'blue') return 0;
    if (horse.color === 'yellow') return Math.PI * 0.5;
    return Math.PI;
  }
  const curIdx =
    ((horse.trackPos % LUDO_TRACK_LENGTH) + LUDO_TRACK_LENGTH) %
    LUDO_TRACK_LENGTH;
  const nextIdx = (curIdx + 1) % LUDO_TRACK_LENGTH;
  const cur = LUDO_TRACK_GRID_COORDS[curIdx];
  const nxt = LUDO_TRACK_GRID_COORDS[nextIdx];
  return Math.atan2(nxt.col - cur.col, nxt.row - cur.row);
}

function intersectRaySphereDist(
  ray: Ray3D,
  center: Vec3,
  radius: number,
): number | null {
  const ocX = ray.origin[0] - center[0];
  const ocY = ray.origin[1] - center[1];
  const ocZ = ray.origin[2] - center[2];
  const b = ocX * ray.dir[0] + ocY * ray.dir[1] + ocZ * ray.dir[2];
  const c = ocX * ocX + ocY * ocY + ocZ * ocZ - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return t > 0 ? t : null;
}

/**
 * Accurate 3D ray-picking against elevated sculpted 3D Horse Knights,
 * legal move landing beacons, and the central courtyard dice tray.
 */
export function pickLudoBoard3D(
  ray: Ray3D,
  state: LudoGameState,
  myActorId: string,
): LudoBoardHitResult | null {
  if (state.currentPlayerId !== myActorId) {
    return null;
  }

  // Intersect tabletop y = 0 plane
  const planeHit =
    Math.abs(ray.dir[1]) > 1e-5 && -ray.origin[1] / ray.dir[1] > 0
      ? (() => {
          const t = -ray.origin[1] / ray.dir[1];
          const wx = ray.origin[0] + ray.dir[0] * t;
          const wz = ray.origin[2] + ray.dir[2] * t;
          return { wx, wz, ...worldXZToGrid(wx, wz) };
        })()
      : null;

  if (state.phase === 'waiting_roll') {
    if (planeHit && Math.hypot(planeHit.gx - 7.5, planeHit.gy - 7.5) <= 2.05) {
      return {
        kind: 'dice_tray',
        color: state.currentColor,
      };
    }
    return null;
  }

  if (state.phase !== 'waiting_move') {
    return null;
  }

  // 1. Test 3D bounding spheres of active player's movable Horse Knights first
  const activePlayer = state.players[state.currentTurnIndex];
  if (activePlayer) {
    const movableIndices = new Set(state.legalMoves.map((m) => m.horseIndex));
    let bestHit: { horseIndex: number; color: LudoColor; dist: number } | null =
      null;

    for (const horse of activePlayer.horses) {
      if (!movableIndices.has(horse.horseIndex)) continue;
      const base = getHorseWorldBase(horse);
      const tLow = intersectRaySphereDist(
        ray,
        [base[0], base[1] + 0.34, base[2]],
        0.42,
      );
      const tHigh = intersectRaySphereDist(
        ray,
        [base[0], base[1] + 0.72, base[2]],
        0.34,
      );
      const t =
        tLow !== null && tHigh !== null
          ? Math.min(tLow, tHigh)
          : (tLow ?? tHigh);
      if (t !== null && (!bestHit || t < bestHit.dist)) {
        bestHit = {
          horseIndex: horse.horseIndex,
          color: horse.color,
          dist: t,
        };
      }
    }

    if (bestHit) {
      return {
        kind: 'horse',
        color: bestHit.color,
        horseIndex: bestHit.horseIndex,
      };
    }
  }

  // 2. Test destination landing beacons on tabletop / home stairs
  if (planeHit) {
    for (const mv of state.legalMoves) {
      const lastStep = mv.path[mv.path.length - 1];
      if (!lastStep) continue;
      const pt = stepToGridCenter(lastStep, state.currentColor);
      if (Math.hypot(planeHit.gx - pt.x, planeHit.gy - pt.y) <= 0.68) {
        return {
          kind: 'move_target',
          color: state.currentColor,
          horseIndex: mv.horseIndex,
          moveId: mv.id,
        };
      }
    }
  }

  return null;
}
