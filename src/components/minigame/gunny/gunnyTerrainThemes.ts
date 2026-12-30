import type { GunnyTerrain } from '@/lib/minigame/gunny/terrain';
import type { MapId } from '@/lib/minigame/gunny/types';

export interface GunnyTerrainTheme {
  readonly id: MapId;
  readonly crustKind: 'grass' | 'sand' | 'snow' | 'ash';
  readonly crustThickness: number;
  readonly crustRim: string;
  readonly crustTop: string;
  readonly crustMid: string;
  readonly crustEdge: string;
  readonly crustShadow: string;
  readonly strataColors: readonly [string, string, string, string];
  readonly pebbleLight: string;
  readonly pebbleDark: string;
  readonly crackColor: string;
  readonly undersideBorder: string;
  readonly undersideShadow: string;
  readonly bedrockBlocks: readonly [string, string, string, string];
  readonly bedrockMortar: string;
  readonly bedrockHighlight: string;
  readonly bedrockShadow: string;
  readonly bedrockCapTop: string;
  readonly bedrockCapEdge: string;
  readonly rivetColor: string;
  readonly scorchOuter: string;
  readonly scorchInner: string;
  readonly scorchChip: string;
  readonly accentDetail?: string;
}

export const GUNNY_TERRAIN_THEMES: Record<MapId, GunnyTerrainTheme> = {
  bridge: {
    id: 'bridge',
    crustKind: 'grass',
    crustThickness: 18,
    crustRim: '#bef264',
    crustTop: '#4ade80',
    crustMid: '#16a34a',
    crustEdge: '#15803d',
    crustShadow: 'rgba(26, 13, 6, 0.46)',
    strataColors: ['#9a5226', '#7c3a18', '#5e2a12', '#3d1b0c'],
    pebbleLight: '#b97b4c',
    pebbleDark: '#42200e',
    crackColor: 'rgba(28, 12, 5, 0.48)',
    undersideBorder: '#261108',
    undersideShadow: 'rgba(18, 9, 4, 0.58)',
    bedrockBlocks: ['#444b54', '#394048', '#4d545e', '#323840'],
    bedrockMortar: '#1b2027',
    bedrockHighlight: 'rgba(203, 213, 225, 0.34)',
    bedrockShadow: 'rgba(15, 23, 42, 0.55)',
    bedrockCapTop: '#64707d',
    bedrockCapEdge: '#272d34',
    rivetColor: '#94a3b8',
    scorchOuter: 'rgba(30, 14, 7, 0.72)',
    scorchInner: 'rgba(16, 9, 6, 0.94)',
    scorchChip: '#b47448',
    accentDetail: '#fef08a',
  },
  gulu: {
    id: 'gulu',
    crustKind: 'grass',
    crustThickness: 19,
    crustRim: '#d9f99d',
    crustTop: '#65a30d',
    crustMid: '#4d7c0f',
    crustEdge: '#3f6212',
    crustShadow: 'rgba(34, 18, 8, 0.44)',
    strataColors: ['#b56c2e', '#945222', '#714026', '#4a352a'],
    pebbleLight: '#d6a56e',
    pebbleDark: '#523422',
    crackColor: 'rgba(42, 24, 14, 0.42)',
    undersideBorder: '#2b1b12',
    undersideShadow: 'rgba(24, 16, 12, 0.54)',
    bedrockBlocks: ['#5c6169', '#4f545c', '#696e77', '#444952'],
    bedrockMortar: '#24272d',
    bedrockHighlight: 'rgba(226, 232, 240, 0.36)',
    bedrockShadow: 'rgba(15, 23, 42, 0.5)',
    bedrockCapTop: '#7b818c',
    bedrockCapEdge: '#363b42',
    rivetColor: '#cbd5e1',
    scorchOuter: 'rgba(36, 18, 9, 0.72)',
    scorchInner: 'rgba(18, 10, 7, 0.94)',
    scorchChip: '#ca8a52',
    accentDetail: '#ffffff',
  },
  antcave: {
    id: 'antcave',
    crustKind: 'sand',
    crustThickness: 17,
    crustRim: '#fef08a',
    crustTop: '#eab308',
    crustMid: '#d97706',
    crustEdge: '#b45309',
    crustShadow: 'rgba(54, 18, 6, 0.48)',
    strataColors: ['#a64b22', '#873316', '#672410', '#42160a'],
    pebbleLight: '#d98c4a',
    pebbleDark: '#4a1c0c',
    crackColor: 'rgba(38, 12, 4, 0.52)',
    undersideBorder: '#260d05',
    undersideShadow: 'rgba(26, 9, 4, 0.58)',
    bedrockBlocks: ['#594b42', '#4c3f37', '#66574d', '#3e332c'],
    bedrockMortar: '#211915',
    bedrockHighlight: 'rgba(253, 230, 138, 0.28)',
    bedrockShadow: 'rgba(24, 13, 8, 0.55)',
    bedrockCapTop: '#7a675a',
    bedrockCapEdge: '#332923',
    rivetColor: '#d97706',
    scorchOuter: 'rgba(42, 16, 6, 0.74)',
    scorchInner: 'rgba(18, 8, 4, 0.95)',
    scorchChip: '#d98a4a',
    accentDetail: '#fdba74',
  },
  icepeak: {
    id: 'icepeak',
    crustKind: 'snow',
    crustThickness: 18,
    crustRim: '#ffffff',
    crustTop: '#f0f9ff',
    crustMid: '#bae6fd',
    crustEdge: '#7dd3fc',
    crustShadow: 'rgba(7, 46, 82, 0.42)',
    strataColors: ['#0ea5e9', '#0284c7', '#0369a1', '#0c4a6e'],
    pebbleLight: '#bae6fd',
    pebbleDark: '#082f49',
    crackColor: 'rgba(224, 242, 254, 0.42)',
    undersideBorder: '#082f49',
    undersideShadow: 'rgba(8, 47, 73, 0.56)',
    bedrockBlocks: ['#384c63', '#2e4054', '#445a73', '#243447'],
    bedrockMortar: '#111d2b',
    bedrockHighlight: 'rgba(186, 230, 253, 0.42)',
    bedrockShadow: 'rgba(8, 22, 38, 0.58)',
    bedrockCapTop: '#6080a1',
    bedrockCapEdge: '#1d2d3d',
    rivetColor: '#bae6fd',
    scorchOuter: 'rgba(12, 54, 88, 0.68)',
    scorchInner: 'rgba(8, 30, 52, 0.9)',
    scorchChip: '#7dd3fc',
    accentDetail: '#e0f2fe',
  },
  volcano: {
    id: 'volcano',
    crustKind: 'ash',
    crustThickness: 16,
    crustRim: '#94a3b8',
    crustTop: '#64748b',
    crustMid: '#44403c',
    crustEdge: '#292524',
    crustShadow: 'rgba(10, 6, 5, 0.58)',
    strataColors: ['#3b3633', '#2c2725', '#1f1b1a', '#120f0e'],
    pebbleLight: '#57534e',
    pebbleDark: '#0c0a09',
    crackColor: 'rgba(234, 88, 12, 0.72)',
    undersideBorder: '#090707',
    undersideShadow: 'rgba(9, 7, 7, 0.68)',
    bedrockBlocks: ['#323036', '#27252b', '#3d3a42', '#1e1c21'],
    bedrockMortar: '#0f0d12',
    bedrockHighlight: 'rgba(251, 146, 60, 0.28)',
    bedrockShadow: 'rgba(9, 8, 12, 0.68)',
    bedrockCapTop: '#524e59',
    bedrockCapEdge: '#1a181e',
    rivetColor: '#ea580c',
    scorchOuter: 'rgba(154, 52, 18, 0.66)',
    scorchInner: 'rgba(12, 8, 7, 0.95)',
    scorchChip: '#f97316',
    accentDetail: '#fb923c',
  },
};

export interface ContourPoint {
  x: number;
  y: number;
}

export interface TerrainContours {
  readonly topRuns: ContourPoint[][];
  readonly bottomRuns: ContourPoint[][];
  readonly topRow: number;
}

export function hash2d(x: number, y: number, seed: number): number {
  let h =
    Math.imul(x, 374761393) ^
    Math.imul(y, 668265263) ^
    Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function smoothRunY(run: ContourPoint[]): ContourPoint[] {
  if (run.length < 3) return run;
  const out: ContourPoint[] = new Array<ContourPoint>(run.length);
  for (let i = 0; i < run.length; i += 1) {
    const p0 = run[Math.max(0, i - 2)].y;
    const p1 = run[Math.max(0, i - 1)].y;
    const p2 = run[i].y;
    const p3 = run[Math.min(run.length - 1, i + 1)].y;
    const p4 = run[Math.min(run.length - 1, i + 2)].y;
    out[i] = {
      x: run[i].x,
      y: (p0 + p1 * 2 + p2 * 4 + p3 * 2 + p4) / 10,
    };
  }
  return out;
}

/**
 * Extracts smooth contiguous top-surface and bottom-cliff contours from the
 * exact collision bitmask without modifying a single collision cell.
 */
export function extractTerrainContours(terrain: GunnyTerrain): TerrainContours {
  const { gridW, gridH, cellSize } = terrain;
  const topRuns: ContourPoint[][] = [];
  const bottomRuns: ContourPoint[][] = [];
  let activeTop: ContourPoint[][] = [];
  let activeBot: ContourPoint[][] = [];
  let topRow: number = gridH;

  for (let gx = 0; gx < gridW; gx += 1) {
    const wx = gx * cellSize + cellSize * 0.5;
    const colTops: number[] = [];
    const colBots: number[] = [];
    let inSolid = false;

    for (let gy = 0; gy < gridH; gy += 1) {
      const solid = terrain.isForeCell(gx, gy);
      if (solid && gy < topRow) topRow = gy;
      if (solid && !inSolid) {
        colTops.push(gy * cellSize);
        inSolid = true;
      } else if (!solid && inSolid) {
        colBots.push(gy * cellSize);
        inSolid = false;
      }
    }
    if (inSolid) colBots.push(gridH * cellSize);

    const nextTop: ContourPoint[][] = [];
    const usedTop = new Set<number>();
    for (const ty of colTops) {
      let bestIdx = -1;
      let bestDiff = 16;
      for (let i = 0; i < activeTop.length; i += 1) {
        if (usedTop.has(i)) continue;
        const last = activeTop[i][activeTop[i].length - 1];
        const diff = Math.abs(last.y - ty);
        if (diff <= bestDiff) {
          bestDiff = diff;
          bestIdx = i;
        }
      }
      if (bestIdx >= 0) {
        usedTop.add(bestIdx);
        activeTop[bestIdx].push({ x: wx, y: ty });
        nextTop.push(activeTop[bestIdx]);
      } else {
        const fresh = [{ x: wx, y: ty }];
        topRuns.push(fresh);
        nextTop.push(fresh);
      }
    }
    activeTop = nextTop;

    const nextBot: ContourPoint[][] = [];
    const usedBot = new Set<number>();
    for (const by of colBots) {
      let bestIdx = -1;
      let bestDiff = 18;
      for (let i = 0; i < activeBot.length; i += 1) {
        if (usedBot.has(i)) continue;
        const last = activeBot[i][activeBot[i].length - 1];
        const diff = Math.abs(last.y - by);
        if (diff <= bestDiff) {
          bestDiff = diff;
          bestIdx = i;
        }
      }
      if (bestIdx >= 0) {
        usedBot.add(bestIdx);
        activeBot[bestIdx].push({ x: wx, y: by });
        nextBot.push(activeBot[bestIdx]);
      } else {
        const fresh = [{ x: wx, y: by }];
        bottomRuns.push(fresh);
        nextBot.push(fresh);
      }
    }
    activeBot = nextBot;
  }

  return {
    topRuns: topRuns.filter((r) => r.length >= 2).map(smoothRunY),
    bottomRuns: bottomRuns.filter((r) => r.length >= 2).map(smoothRunY),
    topRow,
  };
}

export function makeOffscreen(
  w: number,
  h: number,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext('2d') };
}

export function traceSmoothLine(
  ctx: CanvasRenderingContext2D,
  pts: readonly ContourPoint[],
  yOffset = 0,
  step = 2,
): void {
  if (pts.length === 0) return;
  ctx.moveTo(pts[0].x, pts[0].y + yOffset);
  for (let i = step; i < pts.length; i += step) {
    const prev = pts[i - step];
    const curr = pts[i];
    const mx = (prev.x + curr.x) * 0.5;
    const my = (prev.y + curr.y) * 0.5 + yOffset;
    ctx.quadraticCurveTo(prev.x, prev.y + yOffset, mx, my);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last.x, last.y + yOffset);
}
