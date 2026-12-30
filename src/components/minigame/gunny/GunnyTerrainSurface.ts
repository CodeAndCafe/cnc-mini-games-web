import type { GunnyTerrain } from '@/lib/minigame/gunny/terrain';
import type { CraterRecord, MapId, MapSpec } from '@/lib/minigame/gunny/types';
import { GUNNY_WORLD } from '@/lib/minigame/gunny/types';

import { gunnyImageCache } from '@/components/minigame/gunny/GunnySprites';
import {
  extractTerrainContours,
  GUNNY_TERRAIN_THEMES,
  paintGunnyBedrockSurface,
  paintGunnyCrater,
  paintGunnyForegroundSurface,
} from '@/components/minigame/gunny/gunnyTerrainArt';

function makeCanvas(
  w: number,
  h: number,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
  }
  return { canvas, ctx };
}

const sameCrater = (a: CraterRecord, b: CraterRecord): boolean =>
  a.x === b.x && a.y === b.y && a.radius === b.radius;

/**
 * Full-resolution (1600x900) pre-baked battlefield terrain surface.
 * Destructible strata + reinforced granite bedrock are painted ONCE per match
 * onto offscreen canvases masked 1:1 to GunnyTerrain collision cells.
 * Runtime craters patch only their affected bounding rect at 60fps.
 */
export class TerrainCanvasSurface {
  /** Combined destructible soil + reinforced fortress bedrock bitmap. */
  public readonly canvas: HTMLCanvasElement;
  /** First row holding any ground; everything above is empty sky. */
  public topY = 0;

  private readonly mapId: MapId;
  private readonly out: CanvasRenderingContext2D | null;
  private readonly fore: HTMLCanvasElement;
  private readonly foreCtx: CanvasRenderingContext2D | null;
  private readonly baseFore: HTMLCanvasElement;
  private readonly baseBed: HTMLCanvasElement;
  private carved: CraterRecord[] = [];

  constructor(baseTerrain: GunnyTerrain) {
    const w = GUNNY_WORLD.WORLD_WIDTH;
    const h = GUNNY_WORLD.WORLD_HEIGHT;
    this.mapId = baseTerrain.mapId;

    const composed = makeCanvas(w, h);
    this.canvas = composed.canvas;
    this.out = composed.ctx;

    const fore = makeCanvas(w, h);
    this.fore = fore.canvas;
    this.foreCtx = fore.ctx;

    this.baseFore = makeCanvas(w, h).canvas;
    this.baseBed = makeCanvas(w, h).canvas;

    this.paintBase(baseTerrain);
    this.resetToBase();
  }

  private paintBase(terrain: GunnyTerrain): void {
    const theme = GUNNY_TERRAIN_THEMES[terrain.mapId];
    const contours = extractTerrainContours(terrain);
    const sForeCtx = this.baseFore.getContext('2d');
    const sBedCtx = this.baseBed.getContext('2d');
    if (!sForeCtx || !sBedCtx) return;

    paintGunnyForegroundSurface(sForeCtx, terrain, theme, contours);
    paintGunnyBedrockSurface(sBedCtx, terrain, theme, contours);

    // Extra margin above top row for lush overhanging grass blades / snow tufts
    this.topY = Math.max(0, contours.topRow * terrain.cellSize - 16);
  }

  private resetToBase(): void {
    this.carved = [];
    const { width, height } = this.canvas;
    if (this.foreCtx) {
      this.foreCtx.clearRect(0, 0, width, height);
      this.foreCtx.drawImage(this.baseFore, 0, 0, width, height);
    }
    this.compose(0, 0, width, height);
  }

  /** Repaints one 1:1 patch of the combined bitmap without resampling. */
  private compose(x: number, y: number, w: number, h: number): void {
    if (!this.out || w <= 0 || h <= 0) return;
    this.out.clearRect(x, y, w, h);
    this.out.drawImage(this.fore, x, y, w, h, x, y, w, h);
    this.out.drawImage(this.baseBed, x, y, w, h, x, y, w, h);
  }

  /** Dig one hole and undo it so GPU shaders warm up ahead of gameplay. */
  public rehearse(): void {
    this.carveCrater({ x: 400, y: 600, radius: 40 });
    this.resetToBase();
  }

  public syncCraters(craters: readonly CraterRecord[]): void {
    const grew =
      this.carved.length <= craters.length &&
      this.carved.every((c, i) => sameCrater(c, craters[i]));
    if (!grew) this.resetToBase();
    for (let i = this.carved.length; i < craters.length; i += 1) {
      this.carveCrater(craters[i]);
    }
  }

  public carveCrater(crater: CraterRecord): void {
    const { x: cx, y: cy, radius } = crater;
    this.carved.push({ x: cx, y: cy, radius });
    const ctx = this.foreCtx;
    if (radius <= 0 || !ctx) return;

    paintGunnyCrater(ctx, crater, this.mapId);

    const pad = radius + 28;
    const x0 = Math.max(0, Math.floor(cx - pad));
    const y0 = Math.max(0, Math.floor(cy - pad));
    const x1 = Math.min(this.canvas.width, Math.ceil(cx + pad));
    const y1 = Math.min(this.canvas.height, Math.ceil(cy + pad));
    this.compose(x0, y0, x1 - x0, y1 - y0);
  }

  public draw(ctx: CanvasRenderingContext2D): void {
    const h = this.canvas.height - this.topY;
    const w = this.canvas.width;
    ctx.drawImage(this.canvas, 0, this.topY, w, h, 0, this.topY, w, h);
  }
}

/**
 * The painted sky backdrop scaled with strict `cover` aspect preservation once
 * per resize, paired with subtle atmospheric depth haze so the foreground
 * terrain island pops with vivid silhouette contrast.
 */
export class GunnyBackdropLayer {
  private bitmap: HTMLCanvasElement | null = null;
  private key = '';
  private drawW = 0;
  private drawH = 0;

  /** Covers the whole viewport. `ctx` is in CSS pixels. */
  public draw(
    ctx: CanvasRenderingContext2D,
    mapSpec: MapSpec,
    camX: number,
    camY: number,
    viewW: number,
    viewH: number,
    pixelScale: number,
    timeSec: number,
  ): void {
    const img = gunnyImageCache.get(mapSpec.backdropUrl);
    if (!img) {
      renderFallbackSky(ctx, mapSpec, camX, viewW, viewH, timeSec);
      return;
    }
    const key = `${mapSpec.id}|${viewW}|${viewH}|${pixelScale}`;
    if (key !== this.key || !this.bitmap) {
      this.key = key;
      this.rebuild(img, mapSpec, viewW, viewH, pixelScale);
    }
    if (!this.bitmap) return;
    const parallaxX =
      (camX / GUNNY_WORLD.WORLD_WIDTH - 0.5) * -(this.drawW - viewW) * 0.7;
    const parallaxY =
      (camY / GUNNY_WORLD.WORLD_HEIGHT - 0.5) * -(this.drawH - viewH) * 0.45;
    ctx.drawImage(
      this.bitmap,
      (viewW - this.drawW) / 2 + parallaxX,
      (viewH - this.drawH) / 2 + parallaxY,
      this.drawW,
      this.drawH,
    );
  }

  private rebuild(
    img: HTMLImageElement,
    mapSpec: MapSpec,
    viewW: number,
    viewH: number,
    pixelScale: number,
  ): void {
    const cover =
      Math.max(viewW / img.naturalWidth, viewH / img.naturalHeight) * 1.08;
    this.bitmap = document.createElement('canvas');
    this.bitmap.width = Math.ceil(img.naturalWidth * cover * pixelScale);
    this.bitmap.height = Math.ceil(img.naturalHeight * cover * pixelScale);
    this.drawW = this.bitmap.width / pixelScale;
    this.drawH = this.bitmap.height / pixelScale;
    const ctx = this.bitmap.getContext('2d', { alpha: false });
    if (!ctx) return;
    const { width, height } = this.bitmap;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, width, height);

    // Subtle atmospheric horizon haze & chasm depth vignette for foreground pop
    const hazeColor =
      mapSpec.id === 'volcano'
        ? 'rgba(124, 45, 18, 0.22)'
        : mapSpec.id === 'icepeak'
          ? 'rgba(186, 230, 253, 0.16)'
          : 'rgba(248, 250, 252, 0.12)';
    const shade = ctx.createLinearGradient(0, 0, 0, height);
    shade.addColorStop(0, 'rgba(15, 23, 42, 0.18)');
    shade.addColorStop(0.52, hazeColor);
    shade.addColorStop(0.82, 'rgba(15, 23, 42, 0.12)');
    shade.addColorStop(1, 'rgba(15, 23, 42, 0.44)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, width, height);
  }
}

function renderFallbackSky(
  ctx: CanvasRenderingContext2D,
  mapSpec: MapSpec,
  camX: number,
  viewW: number,
  viewH: number,
  timeSec: number,
): void {
  const p = mapSpec.palette;
  const sky = ctx.createLinearGradient(0, 0, 0, viewH);
  sky.addColorStop(0, p.skyTop);
  sky.addColorStop(0.55, p.skyMid);
  sky.addColorStop(1, p.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, viewW, viewH);

  ctx.save();
  const sunX = viewW * 0.78 - (camX - 800) * 0.04;
  const sunY = viewH * 0.22;
  const glow = ctx.createRadialGradient(
    sunX,
    sunY,
    12,
    sunX,
    sunY,
    viewW * 0.24,
  );
  glow.addColorStop(0, 'rgba(255, 250, 220, 0.72)');
  glow.addColorStop(0.4, p.ambientGlow);
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, viewW, viewH);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
  ctx.beginPath();
  ctx.moveTo(0, viewH);
  for (let x = 0; x <= viewW + 40; x += 40) {
    const h =
      viewH * 0.62 +
      Math.sin((x + camX * 0.12) * 0.008) * 48 +
      Math.cos((x + camX * 0.06) * 0.02) * 22;
    ctx.lineTo(x, h);
  }
  ctx.lineTo(viewW, viewH);
  ctx.closePath();
  ctx.fill();

  ctx.globalAlpha = 0.14;
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 4; i += 1) {
    const cx = ((i * 340 + timeSec * 14) % (viewW + 260)) - 130;
    const cy = viewH * (0.16 + i * 0.09);
    ctx.beginPath();
    ctx.ellipse(cx, cy, 92, 22, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function renderAbyssMist(
  ctx: CanvasRenderingContext2D,
  mapId: MapId,
  timeSec: number,
): void {
  const grad = ctx.createLinearGradient(
    0,
    GUNNY_WORLD.ABYSS_Y - 82,
    0,
    GUNNY_WORLD.WORLD_HEIGHT,
  );
  if (mapId === 'volcano') {
    grad.addColorStop(0, 'rgba(234, 88, 12, 0)');
    grad.addColorStop(0.55, 'rgba(234, 88, 12, 0.45)');
    grad.addColorStop(1, 'rgba(254, 215, 170, 0.92)');
  } else if (mapId === 'icepeak') {
    grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
    grad.addColorStop(0.6, 'rgba(186, 230, 253, 0.32)');
    grad.addColorStop(1, 'rgba(224, 242, 254, 0.62)');
  } else {
    grad.addColorStop(0, 'rgba(15, 23, 42, 0)');
    grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.28)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0.78)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, GUNNY_WORLD.ABYSS_Y - 82, GUNNY_WORLD.WORLD_WIDTH, 108);

  if (mapId === 'volcano') {
    ctx.save();
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.72)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 0; x <= GUNNY_WORLD.WORLD_WIDTH; x += 24) {
      const y = GUNNY_WORLD.ABYSS_Y - 4 + Math.sin(x * 0.03 + timeSec * 4) * 4;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }
}
