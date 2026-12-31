import {
  DECOR_BY_ID,
  GEM_BY_ID,
  growthStage,
  PET_BY_ID,
  PLANT_BY_ID,
  POT_BY_ID,
  PROP_SPRITES,
  TOOL_SPRITES,
} from '@/lib/minigame/skygarden/catalog';
import {
  type PlotState,
  DECORS_PER_TIER,
  PLOTS_PER_TIER,
  PROGRESS_MAX,
} from '@/lib/minigame/skygarden/types';

import {
  type CanvasAssetCache,
  type CanvasRenderContext,
  drawSprite,
  resolveActiveSkyTheme,
} from '@/components/minigame/skygarden/SkyGardenCanvasLayers';
import {
  DECOR_PAD_NORM,
  PLOT_LAYOUT_NORM,
} from '@/components/minigame/skygarden/SkyGardenVfxPool';

/* L5: Active Cloud Island + 3 Animated Decor Pads + 8 2.5D Pots + Progressive Auras + Plants */
export function drawL5CloudIslandAndPlots(rc: CanvasRenderContext): void {
  const {
    ctx,
    sheets,
    garden,
    activeTier,
    selectedPlotIndex,
    cssW,
    cssH,
    elapsed,
    cameraY,
    sheetOffsetY,
    hitBoxes,
  } = rc;

  const bobY = Math.sin(elapsed * 1.3) * 2.8 + cameraY + sheetOffsetY;
  const islandW = Math.min(cssW * 0.88, 920);
  const islandH = cssH * 0.58;
  const islandX = cssW * 0.5 - islandW * 0.5;
  const islandY = cssH * 0.37 + bobY;

  ctx.fillStyle = 'rgba(10, 20, 42, 0.2)';
  ctx.beginPath();
  ctx.ellipse(cssW * 0.5, islandY + islandH * 0.89, islandW * 0.43, islandH * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();

  const drewPlatform = drawSprite(ctx, sheets, PROP_SPRITES.cloud_platform, islandX, islandY, islandW, islandH);
  if (!drewPlatform) {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(cssW * 0.5, islandY + islandH * 0.65, islandW * 0.45, islandH * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3 Scenic Decor Pads along rear cloud ridge
  const tierDecors = garden.floorDecors?.[activeTier] ?? [null, null, null];
  const decorSize = Math.min(62, Math.max(42, cssW * 0.072));
  hitBoxes.decorPads = [];

  for (let slot = 0; slot < DECORS_PER_TIER; slot += 1) {
    const pad = DECOR_PAD_NORM[slot];
    const dx = cssW * 0.5 + (pad.x - 0.5) * islandW;
    const dy = cssH * pad.y + bobY;
    const decorId = tierDecors[slot] ?? null;
    hitBoxes.decorPads.push({ slot, x: dx, y: dy, r: decorSize * 0.55 });

    ctx.save();
    ctx.fillStyle = decorId ? 'rgba(255, 255, 255, 0.28)' : 'rgba(255, 255, 255, 0.16)';
    ctx.beginPath();
    ctx.ellipse(dx, dy + decorSize * 0.34, decorSize * 0.45, decorSize * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();

    if (!decorId) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.font = '800 9px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✦', dx, dy + decorSize * 0.38);
      ctx.restore();
      continue;
    }

    const spec = DECOR_BY_ID[decorId];
    if (spec) {
      const sway =
        decorId === 'sakura_lantern' || decorId === 'crystal_chime'
          ? Math.sin(elapsed * 2.4 + slot) * 2.4
          : 0;
      const hover = decorId === 'aurora_statue' ? Math.sin(elapsed * 2.8) * 3 : 0;

      if (decorId === 'rainbow_arch' || decorId === 'aurora_statue' || decorId === 'sakura_lantern') {
        const gCol =
          decorId === 'sakura_lantern'
            ? 'rgba(251, 146, 178, 0.42)'
            : decorId === 'aurora_statue'
              ? 'rgba(52, 211, 153, 0.44)'
              : 'rgba(192, 132, 252, 0.38)';
        const aura = ctx.createRadialGradient(dx, dy, 4, dx, dy, decorSize * 0.65);
        aura.addColorStop(0, gCol);
        aura.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(dx, dy, decorSize * 0.65, 0, Math.PI * 2);
        ctx.fill();
      }

      drawSprite(ctx, sheets, spec.sprite, dx - decorSize * 0.5 + sway, dy - decorSize * 0.52 + hover, decorSize, decorSize);

      if (decorId === 'cloud_windmill') {
        ctx.save();
        ctx.translate(dx, dy - decorSize * 0.14);
        ctx.rotate(elapsed * 2.2);
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.72)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-11, 0);
        ctx.lineTo(11, 0);
        ctx.moveTo(0, -11);
        ctx.lineTo(0, 11);
        ctx.stroke();
        ctx.restore();
      } else if (decorId === 'dew_fountain') {
        const dPhase = (elapsed * 2.4) % 1;
        ctx.fillStyle = '#7dd3fc';
        ctx.beginPath();
        ctx.arc(dx - 8 * dPhase, dy - 10 - Math.sin(dPhase * Math.PI) * 10, 2.2, 0, Math.PI * 2);
        ctx.arc(dx + 8 * dPhase, dy - 10 - Math.sin(dPhase * Math.PI) * 10, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (decorId === 'honey_hive') {
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(dx + Math.cos(elapsed * 4.2) * 16, dy - 12 + Math.sin(elapsed * 5.2) * 6, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // 8 Staggered 2.5D Plots (scaled gracefully for short mobile landscape too)
  const basePlotSize = Math.min(84, Math.max(46, Math.min(cssW * 0.098, cssH * 0.135)));
  const baseIndex = activeTier * PLOTS_PER_TIER;
  hitBoxes.plots = [];

  for (let slot = 0; slot < PLOTS_PER_TIER; slot += 1) {
    const plotIdx = baseIndex + slot;
    const pl: PlotState | undefined = garden.plots[plotIdx];
    if (!pl) continue;
    const norm = PLOT_LAYOUT_NORM[slot];
    const plotSize = basePlotSize * norm.scale;
    const cx = cssW * 0.5 + (norm.x - 0.5) * islandW;
    const cy = cssH * norm.y + bobY;

    hitBoxes.plots.push({ plotIndex: plotIdx, x: cx, y: cy - plotSize * 0.08, r: plotSize * 0.54 });

    if (plotIdx === selectedPlotIndex) {
      ctx.save();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, cy + plotSize * 0.27, plotSize * 0.58, plotSize * 0.23, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = 'rgba(12, 24, 48, 0.26)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + plotSize * 0.29, plotSize * 0.44, plotSize * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();

    if (!pl.potId) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.ellipse(cx, cy + plotSize * 0.2, plotSize * 0.36, plotSize * 0.16, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(15, 34, 58, 0.76)';
      ctx.beginPath();
      ctx.roundRect(cx - 16, cy + plotSize * 0.11, 32, 17, 8.5);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.font = '900 10.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`+${slot + 1}`, cx, cy + plotSize * 0.11 + 12);
      ctx.restore();
      continue;
    }

    if (pl.potLevel > 0) {
      drawPotEnhancementAura(ctx, cx, cy, plotSize, pl.potLevel, elapsed, slot);
    }

    const potSpec = POT_BY_ID[pl.potId];
    if (potSpec) {
      drawSprite(ctx, sheets, potSpec.sprite, cx - plotSize * 0.45, cy - plotSize * 0.18, plotSize * 0.9, plotSize * 0.64);
    }

    if (pl.gemId && GEM_BY_ID[pl.gemId]) {
      ctx.save();
      ctx.fillStyle = GEM_BY_ID[pl.gemId].colorHex;
      ctx.beginPath();
      ctx.arc(cx + plotSize * 0.28, cy + plotSize * 0.18, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }

    if (pl.potLevel > 0) {
      drawMetallicLevelPill(ctx, cx - plotSize * 0.45, cy + plotSize * 0.08, pl.potLevel);
    }

    if (pl.plantId && PLANT_BY_ID[pl.plantId]) {
      drawPlotPlant(ctx, sheets, pl, cx, cy, plotSize, elapsed, slot);
    }
  }
}

function drawPotEnhancementAura(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  plotSize: number,
  potLevel: number,
  elapsed: number,
  slot: number,
): void {
  ctx.save();
  const glowR = plotSize * (0.5 + Math.sin(elapsed * 3.2 + slot) * 0.05);
  const grad = ctx.createRadialGradient(cx, cy + 4, 4, cx, cy + 4, glowR);

  if (potLevel >= 10) {
    const hue = (elapsed * 95 + slot * 45) % 360;
    grad.addColorStop(0, `hsla(${hue}, 95%, 70%, 0.68)`);
    grad.addColorStop(0.55, `hsla(${(hue + 120) % 360}, 92%, 66%, 0.36)`);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy + 4, glowR * 1.12, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 4; i += 1) {
      const a = elapsed * 2.4 + (Math.PI * 2 * i) / 4;
      ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#f472b6';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * plotSize * 0.44, cy + 6 + Math.sin(a) * plotSize * 0.18, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (potLevel >= 7) {
    grad.addColorStop(0, 'rgba(192, 132, 252, 0.58)');
    grad.addColorStop(1, 'rgba(192, 132, 252, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy + 4, glowR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(216, 180, 254, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(cx, cy + plotSize * 0.25, plotSize * 0.48, plotSize * 0.17, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (potLevel >= 4) {
    grad.addColorStop(0, 'rgba(56, 189, 248, 0.54)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy + 4, glowR, 0, Math.PI * 2);
    ctx.fill();
    const a = elapsed * 2.2 + slot;
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * plotSize * 0.38, cy + Math.sin(a) * 10, 2.3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    grad.addColorStop(0, 'rgba(250, 204, 21, 0.44)');
    grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy + 4, glowR * 0.88, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawMetallicLevelPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  level: number,
): void {
  ctx.save();
  const w = level >= 10 ? 31 : 27;
  const h = 16;
  const pillGrad = ctx.createLinearGradient(x, y, x + w, y + h);
  if (level >= 10) {
    pillGrad.addColorStop(0, '#fde047');
    pillGrad.addColorStop(0.5, '#f472b6');
    pillGrad.addColorStop(1, '#38bdf8');
  } else if (level >= 7) {
    pillGrad.addColorStop(0, '#c084fc');
    pillGrad.addColorStop(1, '#6d28d9');
  } else if (level >= 4) {
    pillGrad.addColorStop(0, '#38bdf8');
    pillGrad.addColorStop(1, '#1d4ed8');
  } else {
    pillGrad.addColorStop(0, '#fef08a');
    pillGrad.addColorStop(1, '#ca8a04');
  }
  ctx.fillStyle = pillGrad;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.fillStyle = level >= 4 && level < 10 ? '#ffffff' : '#1e1b4b';
  ctx.font = '900 9.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`+${level}`, x + w * 0.5, y + 11.3);
  ctx.restore();
}

function drawPlotPlant(
  ctx: CanvasRenderingContext2D,
  sheets: CanvasAssetCache,
  pl: PlotState,
  cx: number,
  cy: number,
  plotSize: number,
  elapsed: number,
  slot: number,
): void {
  const plantSpec = pl.plantId ? PLANT_BY_ID[pl.plantId] : undefined;
  if (!plantSpec) return;

  const stage = growthStage(pl.progress);
  const ripe = pl.progress >= PROGRESS_MAX;
  const sway = Math.sin(elapsed * 2.5 + slot * 0.95) * (stage >= 2 ? 3.2 : 1.3);
  const scaleByStage = [0.34, 0.56, 0.8, 1.05][stage] * (ripe ? 1 + Math.sin(elapsed * 4.2 + slot) * 0.04 : 1);
  const pw = plotSize * 0.92 * scaleByStage;
  const ph = plotSize * 0.92 * scaleByStage;

  if (ripe && pl.mutation !== 'none') {
    ctx.save();
    const mGrad = ctx.createRadialGradient(cx, cy - ph * 0.44, 4, cx, cy - ph * 0.44, plotSize * 0.66);
    if (pl.mutation === 'prism') {
      const hue = (elapsed * 130 + slot * 40) % 360;
      mGrad.addColorStop(0, `hsla(${hue}, 100%, 72%, 0.78)`);
      mGrad.addColorStop(0.5, `hsla(${(hue + 140) % 360}, 95%, 65%, 0.45)`);
      mGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    } else if (pl.mutation === 'nebula') {
      mGrad.addColorStop(0, 'rgba(192, 132, 252, 0.72)');
      mGrad.addColorStop(1, 'rgba(192, 132, 252, 0)');
    } else if (pl.mutation === 'crystal') {
      mGrad.addColorStop(0, 'rgba(56, 189, 248, 0.7)');
      mGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    } else {
      mGrad.addColorStop(0, 'rgba(250, 204, 21, 0.72)');
      mGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
    }
    ctx.fillStyle = mGrad;
    ctx.beginPath();
    ctx.arc(cx, cy - ph * 0.44, plotSize * 0.66, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (!ripe && (pl.boostFert || pl.boostMut)) {
    ctx.save();
    ctx.strokeStyle = pl.boostMut ? '#e879f9' : '#fde047';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 8, plotSize * 0.34, plotSize * 0.14, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (stage === 0) {
    ctx.fillStyle = '#7c4421';
    ctx.beginPath();
    ctx.ellipse(cx, cy - 5, 11, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.ellipse(cx - 3.5 + sway * 0.3, cy - 11, 5.5, 3, -0.5, 0, Math.PI * 2);
    ctx.ellipse(cx + 3.5 + sway * 0.3, cy - 12, 5.5, 3, 0.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    drawSprite(ctx, sheets, plantSpec.sprite, cx - pw * 0.5 + sway, cy - ph * 0.88, pw, ph);
  }

  if (ripe) {
    const pulseY = cy - ph * 0.92 - Math.abs(Math.sin(elapsed * 4.2 + slot)) * 5;
    const pillLabel =
      pl.mutation === 'prism'
        ? 'LĂNG KÍNH!'
        : pl.mutation === 'nebula'
          ? 'TINH VÂN'
          : pl.mutation === 'crystal'
            ? 'PHA LÊ'
            : pl.mutation === 'golden'
              ? 'HOÀNG KIM'
              : 'CHÍN!';
    const bw = pillLabel.length > 6 ? 66 : 48;
    ctx.save();
    if (pl.mutation === 'prism') {
      const pGrad = ctx.createLinearGradient(cx - bw / 2, pulseY, cx + bw / 2, pulseY);
      pGrad.addColorStop(0, '#ec4899');
      pGrad.addColorStop(0.5, '#8b5cf6');
      pGrad.addColorStop(1, '#06b6d4');
      ctx.fillStyle = pGrad;
    } else if (pl.mutation === 'nebula') ctx.fillStyle = '#7c3aed';
    else if (pl.mutation === 'crystal') ctx.fillStyle = '#0284c7';
    else if (pl.mutation === 'golden') ctx.fillStyle = '#ca8a04';
    else ctx.fillStyle = '#16a34a';

    ctx.beginPath();
    ctx.roundRect(cx - bw / 2, pulseY - 12, bw, 17, 8.5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 9.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(pillLabel, cx, pulseY);
    ctx.restore();
  } else {
    const barW = plotSize * 0.68;
    const pct = Math.min(1, pl.progress / PROGRESS_MAX);
    ctx.fillStyle = 'rgba(15, 34, 58, 0.78)';
    ctx.beginPath();
    ctx.roundRect(cx - barW / 2, cy + plotSize * 0.32, barW, 6.5, 3.25);
    ctx.fill();
    ctx.fillStyle = pl.watered ? '#38bdf8' : '#22c55e';
    ctx.beginPath();
    ctx.roundRect(cx - barW / 2, cy + plotSize * 0.32, Math.max(4, barW * pct), 6.5, 3.25);
    ctx.fill();
  }

  if (pl.watered && !ripe) {
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(cx + plotSize * 0.33, cy - 16, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  if (pl.pest !== 'none') {
    const px = cx + Math.cos(elapsed * 5.2 + slot) * 14;
    const py = cy - plotSize * 0.56 + Math.sin(elapsed * 6.2 + slot) * 6;
    ctx.save();
    ctx.fillStyle = pl.pest === 'crow' ? '#312e81' : '#e11d48';
    ctx.beginPath();
    ctx.arc(px, py, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.font = '900 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(pl.pest === 'crow' ? 'QUẠ' : 'SÂU', px, py + 3);
    ctx.restore();
  }
}

/* L6: Bezier-Roaming Animated Pets + Ambient Critters + 6 Weather Particle Systems */
export function drawL6PetsAndWeather(rc: CanvasRenderContext): void {
  const { ctx, sheets, pool, garden, cssW, cssH, elapsed, dt, cameraY, sheetOffsetY, reducedMotion, hitBoxes } = rc;
  const activePet = PET_BY_ID[garden.activePetId];

  if (activePet) {
    const p = pool.pet;
    const petSize = Math.min(68, Math.max(48, cssW * 0.084));
    const isFlier =
      activePet.id === 'sky_owl' ||
      activePet.id === 'cloud_dragon' ||
      activePet.id === 'honey_bee' ||
      activePet.id === 'storm_griffin' ||
      activePet.id === 'star_phoenix';
    const hopOffset = isFlier
      ? Math.sin(elapsed * 4.2) * 8 - 8
      : -Math.abs(Math.sin(elapsed * (p.pauseSec > 0 ? 1.8 : 7.5))) * (p.pauseSec > 0 ? 2 : 9);

    const px = p.x * cssW;
    const py = p.y * cssH + cameraY + sheetOffsetY;
    hitBoxes.pet = { x: px, y: py + hopOffset, r: petSize * 0.5 };

    ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
    ctx.beginPath();
    ctx.ellipse(px, py + petSize * 0.34, petSize * 0.32, petSize * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(px, py + hopOffset);
    ctx.scale(p.facing, 1);
    drawSprite(ctx, sheets, activePet.sprite, -petSize * 0.5, -petSize * 0.5, petSize, petSize);
    ctx.restore();

    if (p.heartLife > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.heartLife);
      ctx.fillStyle = '#fb7185';
      ctx.font = '900 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('♥', px, py + hopOffset - petSize * 0.52 - (1.45 - p.heartLife) * 18);
      ctx.restore();
    } else if (p.barkLife > 0) {
      ctx.save();
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.5;
      ctx.font = '900 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText('!', px + p.facing * 18, py + hopOffset - petSize * 0.42);
      ctx.fillText('!', px + p.facing * 18, py + hopOffset - petSize * 0.42);
      ctx.restore();
    }
  } else {
    hitBoxes.pet = { x: 0, y: 0, r: 0 };
  }

  const theme = resolveActiveSkyTheme(garden, rc.activeTier);
  const nightMode = theme === 'starlight' || theme === 'aurora' || theme === 'storm' || theme === 'sunset';
  for (const c of pool.critters) {
    const cx = c.x * cssW;
    const cy = c.y * cssH + sheetOffsetY;
    ctx.save();
    if (nightMode) {
      ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(c.phase));
      ctx.fillStyle = theme === 'aurora' ? '#6ee7b7' : '#fde047';
      ctx.beginPath();
      ctx.arc(cx, cy, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const flap = Math.abs(Math.sin(c.phase * 2.2));
      ctx.fillStyle = c.kind === 'bee' ? '#fde047' : c.hue;
      ctx.beginPath();
      ctx.ellipse(cx - 3, cy, 3.6, 2.2 * flap + 0.8, -0.4, 0, Math.PI * 2);
      ctx.ellipse(cx + 3, cy, 3.6, 2.2 * flap + 0.8, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  const wid = garden.weather.id;
  for (const drop of pool.weather) {
    if (!reducedMotion) {
      if (wid === 'rainy' || wid === 'aurora_storm') {
        drop.y = (drop.y + dt * 0.88) % 1;
        drop.x = (drop.x - dt * 0.14 + 1) % 1;
      } else if (wid === 'meteor_shower') {
        drop.y = (drop.y + dt * 0.52) % 1;
        drop.x = (drop.x + dt * 0.44) % 1;
      } else if (wid === 'sakura_breeze') {
        drop.y = (drop.y + dt * 0.18) % 1;
        drop.x = (drop.x + dt * 0.13 + Math.sin(elapsed * 2 + drop.phase) * dt * 0.04) % 1;
      } else {
        drop.y = (drop.y + Math.sin(elapsed + drop.phase) * dt * 0.05 + 1) % 1;
        drop.x = (drop.x + dt * 0.025) % 1;
      }
    }
    const px = drop.x * cssW;
    const py = drop.y * cssH;
    if (wid === 'rainy' || wid === 'aurora_storm') {
      ctx.strokeStyle =
        wid === 'aurora_storm' && drop.colorIdx === 0
          ? 'rgba(110, 231, 183, 0.8)'
          : 'rgba(186, 230, 253, 0.72)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - 5, py + 15);
      ctx.stroke();
      if (py > cssH * 0.65 && drop.colorIdx === 1) {
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.36)';
        ctx.beginPath();
        ctx.ellipse(px, py + 15, 4.5, 1.8, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (wid === 'sakura_breeze') {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(elapsed * 2 + drop.phase);
      ctx.fillStyle = drop.colorIdx % 2 === 0 ? 'rgba(251, 182, 206, 0.88)' : 'rgba(255, 228, 236, 0.88)';
      ctx.beginPath();
      ctx.ellipse(0, 0, drop.size * 1.4, drop.size * 0.75, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (wid === 'meteor_shower') {
      ctx.strokeStyle = drop.colorIdx === 0 ? 'rgba(196, 181, 253, 0.88)' : 'rgba(253, 224, 71, 0.9)';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - 22, py - 16);
      ctx.stroke();
    } else if (wid === 'crystal_mist') {
      ctx.fillStyle = 'rgba(224, 242, 254, 0.75)';
      ctx.beginPath();
      ctx.arc(px, py, drop.size, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(254, 240, 138, 0.62)';
      ctx.beginPath();
      ctx.arc(px, py, drop.size * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/* L7: Pooled VFX (Watering Can, Rings, Particles, Bezier HUD Trails, Popups, Swipe Ribbon) */
export function drawL7VfxAndSwipe(rc: CanvasRenderContext): void {
  const { ctx, sheets, pool } = rc;

  for (const r of pool.rings) {
    if (!r.active) continue;
    const p = r.life / r.maxLife;
    const rad = r.r0 + (r.r1 - r.r0) * (1 - (1 - p) * (1 - p));
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p);
    ctx.strokeStyle = r.color;
    ctx.lineWidth = r.lineWidth;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, rad, rad * 0.48, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (const wp of pool.waterPours) {
    if (!wp.active) continue;
    const p = wp.life / wp.maxLife;
    ctx.save();
    ctx.globalAlpha = p > 0.8 ? (1 - p) * 5 : 1;
    ctx.translate(wp.x + 18, wp.y - 40);
    ctx.rotate(-0.45 - Math.sin(p * Math.PI) * 0.35);
    drawSprite(ctx, sheets, TOOL_SPRITES.tool_water, -20, -20, 40, 40);
    ctx.restore();
  }

  for (const p of pool.particles) {
    if (!p.active) continue;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p.life / p.maxLife);
    ctx.fillStyle = p.color;
    if (p.shape === 'confetti' || p.shape === 'petal') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size * 1.25, p.size * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.shape === 'star') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.beginPath();
      ctx.moveTo(0, -p.size * 1.3);
      ctx.lineTo(p.size * 0.45, -p.size * 0.45);
      ctx.lineTo(p.size * 1.3, 0);
      ctx.lineTo(p.size * 0.45, p.size * 0.45);
      ctx.lineTo(0, p.size * 1.3);
      ctx.lineTo(-p.size * 0.45, p.size * 0.45);
      ctx.lineTo(-p.size * 1.3, 0);
      ctx.lineTo(-p.size * 0.45, -p.size * 0.45);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  for (const orb of pool.trails) {
    if (!orb.active || orb.t < 0) continue;
    const u = Math.min(1, orb.t);
    const inv = 1 - u;
    const ox = inv * inv * orb.sx + 2 * inv * u * orb.cx + u * u * orb.tx;
    const oy = inv * inv * orb.sy + 2 * inv * u * orb.cy + u * u * orb.ty;
    ctx.save();
    if (orb.sprite) {
      const sz = 24 * (1 - u * 0.35);
      drawSprite(ctx, sheets, orb.sprite, ox - sz * 0.5, oy - sz * 0.5, sz, sz);
    } else {
      ctx.fillStyle = orb.color;
      ctx.strokeStyle = orb.rimColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(ox, oy, orb.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  if (pool.swipePoints.length >= 2) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 1; i < pool.swipePoints.length; i += 1) {
      const a = pool.swipePoints[i - 1];
      const b = pool.swipePoints[i];
      const alpha = Math.max(0, Math.min(1, b.life / 0.32));
      ctx.strokeStyle = `rgba(253, 224, 71, ${alpha * 0.85})`;
      ctx.lineWidth = 4 + alpha * 6;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  for (const pop of pool.popups) {
    if (!pop.active) continue;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - Math.max(0, pop.life - 0.55) / (pop.maxLife - 0.55));
    ctx.font = `900 ${Math.round(13 * pop.scale)}px 'Nunito', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = pop.stroke;
    ctx.strokeText(pop.text, pop.x, pop.y);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
    ctx.restore();
  }
}
