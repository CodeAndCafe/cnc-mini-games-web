import {
  CAMPAIGN_PROP_SPRITES,
  getTierSkyTheme,
  PROP_SPRITES,
  SPECIAL_ICON_SPRITES,
  TIER_CATALOG,
} from '@/lib/minigame/skygarden/catalog';
import {
  type SkyGardenSpriteSheetKey,
  type SkyGardenState,
  type SkyThemeId,
  type SpriteCell,
  NUM_TIERS,
} from '@/lib/minigame/skygarden/types';

import type { SkyGardenVfxPool } from '@/components/minigame/skygarden/SkyGardenVfxPool';

export type BackdropAssetKey =
  | 'backdrop'
  | 'backdropSunset'
  | 'backdropSakura'
  | 'backdropStorm'
  | 'backdropAurora'
  | 'backdropCosmos';

export type CanvasAssetCache = Record<
  SkyGardenSpriteSheetKey | BackdropAssetKey,
  HTMLImageElement
>;

export interface CanvasHitBoxes {
  airship: { x: number; y: number; w: number; h: number };
  visitor: { x: number; y: number; w: number; h: number };
  pet: { x: number; y: number; r: number };
  unlockBlossom: { x: number; y: number; r: number } | null;
  decorPads: Array<{ slot: number; x: number; y: number; r: number }>;
  plots: Array<{ plotIndex: number; x: number; y: number; r: number }>;
}

export interface CanvasRenderContext {
  ctx: CanvasRenderingContext2D;
  sheets: CanvasAssetCache;
  pool: SkyGardenVfxPool;
  garden: SkyGardenState;
  activeTier: number;
  selectedPlotIndex: number;
  cssW: number;
  cssH: number;
  elapsed: number;
  dt: number;
  cameraY: number;
  sheetOffsetY: number;
  reducedMotion: boolean;
  isVisiting: boolean;
  canUnlockNextTier: boolean;
  hasObjectiveRibbon: boolean;
  visitorName: string;
  hitBoxes: CanvasHitBoxes;
}

export function resolveActiveSkyTheme(
  garden: SkyGardenState,
  activeTier: number,
): SkyThemeId {
  if (garden.weather.id === 'aurora_storm') return 'aurora';
  if (garden.weather.id === 'sakura_breeze') return 'sakura';
  if (garden.weather.id === 'meteor_shower') return 'starlight';
  return getTierSkyTheme(activeTier);
}

export function drawSprite(
  ctx: CanvasRenderingContext2D,
  sheets: CanvasAssetCache,
  cell: SpriteCell,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
): boolean {
  const img = sheets[cell.sheet];
  if (!img || !img.complete || img.naturalWidth <= 0) return false;
  const sw = img.naturalWidth / cell.cols;
  const sh = img.naturalHeight / cell.rows;
  ctx.drawImage(img, cell.col * sw, cell.row * sh, sw, sh, dx, dy, dw, dh);
  return true;
}

function backdropKeyForTheme(theme: SkyThemeId): BackdropAssetKey {
  if (theme === 'sakura') return 'backdropSakura';
  if (theme === 'storm') return 'backdropStorm';
  if (theme === 'aurora') return 'backdropAurora';
  if (theme === 'starlight') return 'backdropCosmos';
  if (theme === 'sunset') return 'backdropSunset';
  return 'backdrop';
}

/* L0: Dynamic Sky Dome, 6 WebP Backdrops, Sunbeams, Aurora Curtains, Twinkling Stars */
export function drawL0SkyDome(rc: CanvasRenderContext): void {
  const { ctx, sheets, cssW, cssH, elapsed, cameraY, garden, activeTier } = rc;
  const theme = resolveActiveSkyTheme(garden, activeTier);
  const bgImg = sheets[backdropKeyForTheme(theme)];

  const grad = ctx.createLinearGradient(0, 0, 0, cssH);
  if (theme === 'starlight') {
    grad.addColorStop(0, '#0d1030');
    grad.addColorStop(0.55, '#291f5e');
    grad.addColorStop(1, '#4a2d7d');
  } else if (theme === 'aurora') {
    grad.addColorStop(0, '#0b2838');
    grad.addColorStop(0.58, '#14596b');
    grad.addColorStop(1, '#39b59d');
  } else if (theme === 'storm') {
    grad.addColorStop(0, '#172542');
    grad.addColorStop(0.58, '#2b446e');
    grad.addColorStop(1, '#5d7b9e');
  } else if (theme === 'sakura') {
    grad.addColorStop(0, '#e87ea1');
    grad.addColorStop(0.56, '#f9b4c4');
    grad.addColorStop(1, '#fff0d9');
  } else if (theme === 'sunset') {
    grad.addColorStop(0, '#8f2d56');
    grad.addColorStop(0.55, '#f06c64');
    grad.addColorStop(1, '#fde2a3');
  } else {
    grad.addColorStop(0, '#1c92e6');
    grad.addColorStop(0.58, '#67c7f9');
    grad.addColorStop(1, '#dff5ff');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, cssW, cssH);

  if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
    const driftX = Math.sin(elapsed * 0.14) * 14;
    const paraY = (cameraY % 40) * 0.18;
    const scale = Math.max(
      (cssW + 32) / bgImg.naturalWidth,
      (cssH + 28) / bgImg.naturalHeight,
    );
    const drawW = bgImg.naturalWidth * scale;
    const drawH = bgImg.naturalHeight * scale;
    ctx.drawImage(
      bgImg,
      (cssW - drawW) * 0.5 + driftX,
      (cssH - drawH) * 0.5 + paraY,
      drawW,
      drawH,
    );
  }

  if (theme === 'daylight' || theme === 'sunset') {
    ctx.save();
    ctx.globalAlpha = theme === 'daylight' ? 0.11 : 0.14;
    for (let i = 0; i < 4; i += 1) {
      const bx = cssW * (0.18 + i * 0.22) + Math.sin(elapsed * 0.25 + i) * 16;
      const rayGrad = ctx.createLinearGradient(bx, 0, bx + 50, cssH * 0.72);
      rayGrad.addColorStop(0, '#fef08a');
      rayGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(bx - 22, 0);
      ctx.lineTo(bx + 26, 0);
      ctx.lineTo(bx + 110, cssH * 0.75);
      ctx.lineTo(bx + 18, cssH * 0.75);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  } else if (theme === 'aurora') {
    ctx.save();
    for (let i = 0; i < 3; i += 1) {
      const yBase = cssH * (0.16 + i * 0.08);
      const aGrad = ctx.createLinearGradient(0, yBase - 35, 0, yBase + 75);
      aGrad.addColorStop(0, 'rgba(52, 211, 153, 0)');
      aGrad.addColorStop(
        0.45,
        i % 2 === 0 ? 'rgba(52, 211, 153, 0.22)' : 'rgba(167, 139, 250, 0.18)',
      );
      aGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = aGrad;
      ctx.beginPath();
      ctx.moveTo(0, yBase + 60);
      for (let x = 0; x <= cssW; x += 48) {
        ctx.lineTo(x, yBase + Math.sin(x * 0.008 + elapsed * (0.7 + i * 0.2) + i) * 22);
      }
      ctx.lineTo(cssW, yBase + 85);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  } else if (theme === 'starlight') {
    ctx.save();
    for (let i = 0; i < 24; i += 1) {
      const sx = ((i * 197.3) % 100) * 0.01 * cssW;
      const sy = ((i * 83.7) % 52) * 0.01 * cssH;
      ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(elapsed * (1.2 + (i % 4) * 0.4) + i));
      ctx.fillStyle = i % 3 === 0 ? '#fde047' : '#e0e7ff';
      ctx.beginPath();
      ctx.arc(sx, sy, i % 5 === 0 ? 2.1 : 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (theme === 'storm') {
    if (Math.sin(elapsed * 2.7) * Math.sin(elapsed * 7.3) > 0.94) {
      ctx.fillStyle = 'rgba(186, 230, 253, 0.16)';
      ctx.fillRect(0, 0, cssW, cssH);
    }
  }

  if (garden.weather.id === 'rainy') {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
    ctx.fillRect(0, 0, cssW, cssH);
  } else if (garden.weather.id === 'crystal_mist') {
    ctx.fillStyle = 'rgba(186, 230, 253, 0.14)';
    ctx.fillRect(0, 0, cssW, cssH);
  }
}

/* L1: Far Floating Archipelagos & Soft Drifting Cloud Ribbons */
export function drawL1FarClouds(rc: CanvasRenderContext): void {
  const { ctx, cssW, cssH, elapsed, garden, activeTier } = rc;
  const theme = resolveActiveSkyTheme(garden, activeTier);
  const darkSky = theme === 'storm' || theme === 'aurora' || theme === 'starlight';
  ctx.save();
  ctx.fillStyle = darkSky ? 'rgba(148, 197, 255, 0.14)' : 'rgba(255, 255, 255, 0.34)';
  for (let i = 0; i < 4; i += 1) {
    const cx = ((elapsed * (10 + i * 4) + i * cssW * 0.31) % (cssW + 220)) - 110;
    const cy = cssH * (0.2 + i * 0.11);
    const rw = 64 + i * 16;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rw, 15 + i * 2, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - rw * 0.35, cy + 5, rw * 0.55, 11, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + rw * 0.36, cy + 4, rw * 0.5, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/* L2: Multi-Cloud Vertical Tower Neighbors (Floor N+1 top belly & Floor N-1 canopy bottom) */
export function drawL2VerticalTowerNeighbors(rc: CanvasRenderContext): void {
  const { ctx, cssW, cssH, activeTier, garden, cameraY, sheetOffsetY, elapsed } = rc;
  const bob = Math.sin(elapsed * 1.1) * 2.5;
  const baseOffset = cameraY + sheetOffsetY;

  if (activeTier < NUM_TIERS - 1) {
    const unlockedAbove = activeTier + 1 < garden.unlockedTiers;
    const topY = cssH * 0.05 + baseOffset * 0.55 + bob;
    ctx.save();
    ctx.globalAlpha = unlockedAbove ? 0.55 : 0.32;
    ctx.fillStyle = unlockedAbove ? '#f1f5f9' : '#94a3b8';
    ctx.beginPath();
    ctx.ellipse(cssW * 0.5, topY - 12, cssW * 0.34, 24, 0, 0, Math.PI * 2);
    ctx.ellipse(cssW * 0.34, topY - 4, cssW * 0.18, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(cssW * 0.66, topY - 4, cssW * 0.18, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (activeTier > 0) {
    const botY = cssH * 0.96 + baseOffset * 0.55 - bob;
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.ellipse(cssW * 0.5, botY + 12, cssW * 0.38, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.ellipse(cssW * 0.44, botY + 2, 26, 12, 0, 0, Math.PI * 2);
    ctx.ellipse(cssW * 0.56, botY + 4, 24, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/* L3: Living Spiral Beanstalk Vine Trunk + Swaying Leaves + Sap Motes + Unlock Blossom */
export function drawL3BeanstalkVine(rc: CanvasRenderContext): void {
  const { ctx, sheets, cssW, cssH, elapsed, activeTier, garden, canUnlockNextTier, hitBoxes } = rc;
  const vineX = Math.max(24, Math.min(46, cssW * 0.055));

  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#14532d';
  ctx.lineWidth = 14;
  ctx.beginPath();
  for (let y = -16; y <= cssH + 16; y += 22) {
    const x = vineX + Math.sin(y * 0.038 + elapsed * 1.1) * 5;
    if (y === -16) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = '#22c55e';
  ctx.lineWidth = 7.5;
  ctx.stroke();
  ctx.strokeStyle = '#86efac';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  for (let i = 0; i < 6; i += 1) {
    const ly = cssH * (0.16 + i * 0.145);
    const lx = vineX + Math.sin(ly * 0.038 + elapsed * 1.1) * 5;
    const dir = i % 2 === 0 ? 1 : -1;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(dir * 0.45 + Math.sin(elapsed * 2 + i) * 0.18);
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.ellipse(dir * 13, 0, 14, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#bbf7d0';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(dir * 22, 0);
    ctx.stroke();
    ctx.restore();
  }

  for (let i = 0; i < 6; i += 1) {
    const sy = (1 - ((elapsed * 0.16 + i / 6) % 1)) * cssH;
    const sx = vineX + Math.sin(sy * 0.038 + elapsed * 1.1) * 5 + Math.sin(elapsed * 3 + i) * 4;
    ctx.fillStyle = 'rgba(253, 224, 71, 0.85)';
    ctx.beginPath();
    ctx.arc(sx, sy, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  hitBoxes.unlockBlossom = null;
  if (canUnlockNextTier && garden.unlockedTiers < NUM_TIERS) {
    const bx = vineX + 18;
    const by = Math.max(88, cssH * 0.21);
    const pulse = 1 + Math.sin(elapsed * 4.5) * 0.08;
    const glow = ctx.createRadialGradient(bx, by, 4, bx, by, 28 * pulse);
    glow.addColorStop(0, 'rgba(253, 224, 71, 0.85)');
    glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(bx, by, 28 * pulse, 0, Math.PI * 2);
    ctx.fill();

    drawSprite(ctx, sheets, CAMPAIGN_PROP_SPRITES.beanstalk_node, bx - 18, by - 18, 36, 36);
    ctx.fillStyle = 'rgba(66, 32, 6, 0.9)';
    ctx.beginPath();
    ctx.roundRect(bx - 22, by + 18, 44, 15, 7);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.font = '900 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Mở T${garden.unlockedTiers + 1}!`, bx, by + 28.5);
    hitBoxes.unlockBlossom = { x: bx, y: by, r: 28 };
  }

  if (!rc.hasObjectiveRibbon) {
    const tierName = TIER_CATALOG[activeTier]?.nameVi ?? `Tầng ${activeTier + 1}`;
    const pillY = Math.max(62, cssH * 0.115);
    const labelText = `T${activeTier + 1} · ${tierName}`;
    ctx.font = '800 10.5px system-ui, sans-serif';
    const pillW = Math.min(200, ctx.measureText(labelText).width + 20);
    ctx.fillStyle = 'rgba(15, 34, 58, 0.78)';
    ctx.beginPath();
    ctx.roundRect(vineX + 12, pillY, pillW, 22, 11);
    ctx.fill();
    ctx.strokeStyle = 'rgba(186, 236, 255, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'left';
    ctx.fillText(labelText, vineX + 22, pillY + 14.5);
  }
  ctx.restore();
}

/* L4: Docking Airship (spinning propeller, steam, 2.2s launch) + Visiting Merchant Balloon */
export function drawL4AirshipAndVisitor(rc: CanvasRenderContext): void {
  const { ctx, sheets, pool, garden, cssW, cssH, elapsed, dt, hitBoxes, isVisiting, visitorName } = rc;

  if (!isVisiting) {
    const vSize = Math.min(72, Math.max(52, cssW * 0.088));
    const vx = Math.max(76, cssW * 0.155) + Math.sin(elapsed * 0.65) * 6;
    const vy = Math.max(92, cssH * 0.19) + Math.cos(elapsed * 1.15) * 5;
    drawSprite(ctx, sheets, SPECIAL_ICON_SPRITES.icon_visitor_balloon, vx, vy, vSize, vSize);

    const displayLabel =
      visitorName.length > 15 ? `${visitorName.slice(0, 14)}...` : visitorName;
    ctx.save();
    ctx.font = '900 9.5px system-ui, sans-serif';
    const pillW = Math.max(vSize * 1.15, ctx.measureText(displayLabel).width + 18);
    const pillX = vx + vSize * 0.5 - pillW * 0.5;
    const pillY = vy + vSize * 0.88;
    ctx.fillStyle = 'rgba(68, 25, 42, 0.9)';
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, 18, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.textAlign = 'center';
    ctx.fillText(displayLabel, vx + vSize * 0.5, pillY + 12.2);
    ctx.restore();
    hitBoxes.visitor = { x: Math.min(vx, pillX), y: vy, w: Math.max(vSize, pillW), h: vSize + 20 };
  } else {
    hitBoxes.visitor = { x: 0, y: 0, w: 0, h: 0 };
  }

  const pierW = Math.min(92, Math.max(64, cssW * 0.11));
  const pierX = cssW * 0.72;
  const pierY = Math.max(92, cssH * 0.21);
  drawSprite(ctx, sheets, CAMPAIGN_PROP_SPRITES.airship_pier, pierX, pierY, pierW, pierW * 0.75);

  const airW = Math.min(118, Math.max(78, cssW * 0.145));
  const airH = airW;
  let airX = pierX - airW * 0.08 + Math.sin(elapsed * 0.8) * 6;
  let airY = pierY - airH * 0.52 + Math.sin(elapsed * 1.6) * 4;

  if (pool.airship.launching) {
    const lt = pool.airship.launchTime;
    if (lt < 1.35) {
      const ease = (lt / 1.35) * (lt / 1.35);
      airX += ease * cssW * 0.42;
      airY -= ease * cssH * 0.36;
    } else {
      const p = (lt - 1.35) / 0.85;
      const ease = 1 - (1 - p) * (1 - p);
      airX = pierX - airW * 0.08 - (1 - ease) * cssW * 0.38;
      airY = pierY - airH * 0.52 - (1 - ease) * 40;
    }
  }

  pool.airship.steamAccum += dt;
  if (pool.airship.steamAccum >= 0.42 && !rc.reducedMotion) {
    pool.airship.steamAccum = 0;
    pool.spawnParticle({
      x: airX + airW * 0.24,
      y: airY + airH * 0.52,
      vx: -12 - Math.random() * 10,
      vy: -22 - Math.random() * 12,
      gravity: -8,
      maxLife: 0.9,
      color: 'rgba(255, 255, 255, 0.78)',
      size: 5 + Math.random() * 4,
      shape: 'steam',
      rot: 0,
      vrot: 0,
    });
  }

  drawSprite(ctx, sheets, PROP_SPRITES.airship, airX, airY, airW, airH);

  ctx.save();
  ctx.translate(airX + airW * 0.14, airY + airH * 0.54);
  ctx.rotate(pool.airship.propAngle);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-7, 0);
  ctx.lineTo(7, 0);
  ctx.moveTo(0, -7);
  ctx.lineTo(0, 7);
  ctx.stroke();
  ctx.restore();

  const doneCrates = garden.airship.crates.filter((c) => c.fulfilled).length;
  const anyReady = garden.airship.crates.some((c) => {
    if (c.fulfilled) return false;
    const have =
      c.itemKind === 'product'
        ? (garden.products[c.itemId] ?? 0)
        : (garden.crops[c.itemId] ?? 0);
    return have >= c.quantity;
  });

  const badgeW = Math.max(76, airW * 0.78);
  const badgeX = airX + (airW - badgeW) * 0.5;
  const badgeY = airY + airH * 0.82;
  ctx.save();
  ctx.fillStyle = anyReady ? 'rgba(6, 78, 59, 0.94)' : 'rgba(15, 34, 58, 0.88)';
  ctx.beginPath();
  ctx.roundRect(badgeX, badgeY, badgeW, 19, 9.5);
  ctx.fill();
  ctx.strokeStyle = anyReady ? '#4ade80' : 'rgba(253, 224, 71, 0.65)';
  ctx.lineWidth = anyReady ? 2 : 1.2;
  ctx.stroke();
  ctx.fillStyle = anyReady ? '#dcfce7' : '#fde047';
  ctx.font = '900 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    anyReady ? `Giao ngay! ${doneCrates}/3` : `Khí Cầu ${doneCrates}/3`,
    badgeX + badgeW * 0.5,
    badgeY + 13,
  );
  ctx.restore();

  hitBoxes.airship = { x: airX, y: airY, w: airW, h: airH + 20 };
}
