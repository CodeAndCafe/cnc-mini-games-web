/**
 * Sky Garden scene layout: what the scene shows and where each part stands.
 *
 * Shared byte for byte by the web client and the Android web shell, so it imports nothing.
 */

export interface SceneCell {
  sheet: string;
  col: number;
  row: number;
  cols: number;
  rows: number;
}

export type SceneTheme = 'daylight' | 'sunset' | 'sakura' | 'storm' | 'aurora' | 'starlight';

export interface ScenePlot {
  pot: SceneCell | null;
  potLevel: number;
  gemColor: string | null;
  plant: SceneCell | null;
  /** 0 seedling, 1 sprout, 2 budding, 3 fully grown */
  stage: number;
  /** 0..1 */
  growth: number;
  ripe: boolean;
  watered: boolean;
  boosted: 'none' | 'fert' | 'mut';
  mutation: string;
  mutationLabel: string;
  pest: 'none' | 'bug' | 'crow';
}

export interface SceneModel {
  tier: number;
  theme: SceneTheme;
  weatherId: string;
  plots: ScenePlot[];
  decors: Array<SceneCell | null>;
  pet: { sprite: SceneCell; flies: boolean } | null;
  airship: { sprite: SceneCell; label: string; ready: boolean } | null;
  visitor: { sprite: SceneCell; label: string } | null;
}

export type SceneImage = HTMLImageElement | null | undefined;

export interface SceneImages {
  sheet: (key: string) => SceneImage;
  backdrop: (theme: SceneTheme) => SceneImage;
  /** 4x4 scene sprites: seedlings, pests, butterflies, clouds, ground patch */
  props: () => SceneImage;
  shelf: () => SceneImage;
}

export interface SceneInsets {
  top: number;
  bottom: number;
}

export interface SceneFrame {
  model: SceneModel;
  selectedSlot: number;
  /** Seconds since the previous frame, already clamped by the caller. */
  dt: number;
  reducedMotion: boolean;
  /** Extra upward shift, for example while a bottom sheet covers the garden. */
  lift: number;
}

export type SceneHit =
  | { kind: 'plot'; slot: number; x: number; y: number }
  | { kind: 'decor'; slot: number }
  | { kind: 'airship' }
  | { kind: 'visitor' }
  | { kind: 'pet' }
  | { kind: 'sky' };

export interface PlotSpot {
  x: number;
  /** Ground line the pot stands on */
  y: number;
  cell: number;
}

export interface SceneLayout {
  w: number;
  h: number;
  rows: number;
  cell: number;
  shelfW: number;
  plots: PlotSpot[];
  decors: PlotSpot[];
  shelves: Array<{ x: number; y: number; w: number }>;
  airship: { x: number; y: number; size: number };
  visitor: { x: number; y: number; size: number };
}

export const PLOTS = 8;
export const DECORS = 3;

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Places two rows of four pots, or one row of eight on short landscape screens. */
export function computeSceneLayout(w: number, h: number, insets: SceneInsets): SceneLayout {
  const top = insets.top;
  const usable = Math.max(120, h - top - insets.bottom);
  const oneRow = w > h && usable < 330;
  const rows = oneRow ? 1 : 2;
  const perRow = PLOTS / rows;

  const sky = oneRow ? clamp(usable * 0.24, 30, 70) : clamp(usable * 0.2, 56, 150);
  const rowH = (usable - sky) / rows;
  const maxShelfW = oneRow ? 980 : 820;
  const shelfW = Math.min(w * (w < 560 ? 0.95 : 0.78), maxShelfW);
  const cell = clamp(Math.min((shelfW * 0.94) / perRow, rowH * 0.58), 40, 150);
  // Keep the pots together on wide screens instead of spreading them over the whole shelf.
  const pitch = Math.min((shelfW * 0.92) / perRow, cell * 1.42);
  const usedW = Math.min(shelfW, pitch * perRow * 1.1);

  const plots: PlotSpot[] = [];
  const shelves: SceneLayout['shelves'] = [];
  for (let r = 0; r < rows; r += 1) {
    const y = top + sky + rowH * r + rowH * 0.74;
    // A small stagger makes the two shelves read as separate floating islands.
    const shift = oneRow ? 0 : (r === 0 ? -1 : 1) * Math.min(w * 0.012, 14);
    shelves.push({ x: w * 0.5 + shift, y, w: usedW });
    for (let c = 0; c < perRow; c += 1) {
      plots.push({ x: w * 0.5 + shift + (c - (perRow - 1) / 2) * pitch, y, cell });
    }
  }

  const decors: PlotSpot[] = [];
  for (let s = 0; s < DECORS; s += 1) {
    const x = shelves[0].x + (s - 1) * pitch * (oneRow ? 2 : 1);
    decors.push({ x, y: shelves[0].y - cell * 0.12, cell: cell * 0.6 });
  }

  const skyY = top + sky * 0.48;
  const airSize = clamp(sky * 1.05, 54, 128);
  // With room beside the shelves the visitors float there, clear of the tallest plants.
  const beside = usedW * 0.5 + airSize * 0.95;
  const roomy = beside + airSize * 0.6 < w * 0.5;
  return {
    w,
    h,
    rows,
    cell,
    shelfW: usedW,
    plots,
    decors,
    shelves,
    airship: { x: w * 0.5 + (roomy ? beside : usedW * 0.27), y: roomy ? skyY + airSize * 0.5 : skyY, size: airSize },
    visitor: { x: w * 0.5 - (roomy ? beside : usedW * 0.29), y: roomy ? skyY + airSize * 0.5 : skyY, size: airSize * 0.82 },
  };
}

export const PROP = {
  seedling: 0,
  sprout: 1,
  bud: 2,
  withered: 3,
  bug: 4,
  crow: 5,
  crowFly: 6,
  bee: 7,
  butterflyBlue: 8,
  butterflyYellow: 9,
  drop: 10,
  sparkle: 11,
  cloudWide: 12,
  cloudRound: 13,
  sign: 14,
  patch: 15,
} as const;

export const SKY_FALLBACK: Record<SceneTheme, [string, string]> = {
  daylight: ['#3aa6ec', '#dff5ff'],
  sunset: ['#b3476b', '#fde2a3'],
  sakura: ['#ec92b0', '#fff0d9'],
  storm: ['#24365c', '#5d7b9e'],
  aurora: ['#0f3546', '#39b59d'],
  starlight: ['#151a45', '#4a2d7d'],
};

export const MUTATION_COLOR: Record<string, string> = {
  golden: '#facc15',
  crystal: '#38bdf8',
  nebula: '#a855f7',
  prism: '#ec4899',
};

export function ready(img: SceneImage): img is HTMLImageElement {
  return Boolean(img && img.complete && img.naturalWidth > 0);
}

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

/** Something that floats through the scene: petals, clouds, butterflies. */
export interface Drifter {
  x: number;
  y: number;
  phase: number;
  speed: number;
  size: number;
  kind: number;
}

export function makePetals(): Drifter[] {
  return Array.from({ length: 34 }, (_, i) => ({
    x: ((i + 0.5) * 0.7548776662) % 1,
    y: ((i + 0.5) * 0.5698402909) % 1,
    phase: i * 0.9,
    speed: 0.8 + (i % 5) * 0.12,
    size: 2.4 + (i % 4) * 1.1,
    kind: i % 4,
  }));
}

export function makeClouds(): Drifter[] {
  return Array.from({ length: 4 }, (_, i) => ({
    x: (i * 0.37 + 0.1) % 1,
    y: 0.12 + i * 0.19,
    phase: i * 2.1,
    speed: 0.006 + (i % 3) * 0.003,
    size: 0.24 + (i % 2) * 0.1,
    kind: i % 2 === 0 ? PROP.cloudWide : PROP.cloudRound,
  }));
}

export function makeCritters(): Drifter[] {
  return Array.from({ length: 4 }, (_, i) => ({
    x: 0.15 + i * 0.23,
    y: 0.3 + (i % 3) * 0.17,
    phase: i * 1.7,
    speed: 0.05 + (i % 3) * 0.014,
    size: 0.26,
    kind: [PROP.butterflyBlue, PROP.bee, PROP.butterflyYellow, PROP.butterflyBlue][i],
  }));
}
