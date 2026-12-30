'use client';

import React, { useEffect, useRef } from 'react';

import {
  GEM_BY_ID,
  growthStage,
  PET_BY_ID,
  PLANT_BY_ID,
  POT_BY_ID,
  PROP_SPRITES,
  SKYGARDEN_ASSETS,
  TIER_CATALOG,
  WEATHER_CATALOG,
} from '@/lib/minigame/skygarden/catalog';
import {
  type PlotState,
  type SkyGardenState,
  type SpriteCell,
  PLOTS_PER_TIER,
  PROGRESS_MAX,
} from '@/lib/minigame/skygarden/types';

export interface SkyGardenBurstSignal {
  seq: number;
  plotIndex?: number;
  kind: 'harvest' | 'water' | 'pest' | 'enhance' | 'airship' | 'rare';
  label?: string;
}

export interface SkyGardenCanvasProps {
  garden: SkyGardenState;
  activeTier: number;
  selectedPlotIndex: number;
  visitingName?: string | null;
  burstSignal?: SkyGardenBurstSignal | null;
  onSelectPlot: (plotIndex: number) => void;
  onAirshipClick?: () => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  text?: string;
}

interface WeatherDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
}

type CanvasSheetKey =
  | 'backdrop'
  | 'backdropSunset'
  | 'backdropCosmos'
  | 'plantsA'
  | 'plantsB'
  | 'potsPets'
  | 'machinesProps'
  | 'gemsToolsWeather';

const PLOT_LAYOUT_NORM: ReadonlyArray<{ x: number; y: number }> = [
  { x: 0.21, y: 0.56 },
  { x: 0.4, y: 0.54 },
  { x: 0.6, y: 0.54 },
  { x: 0.79, y: 0.56 },
  { x: 0.25, y: 0.75 },
  { x: 0.42, y: 0.77 },
  { x: 0.58, y: 0.77 },
  { x: 0.75, y: 0.75 },
];

const TIER_SKY_OVERLAY: readonly string[] = [
  'rgba(14, 165, 233, 0.14)',
  'rgba(56, 189, 248, 0.2)',
  'rgba(125, 211, 252, 0.26)',
  'rgba(234, 88, 12, 0.18)',
  'rgba(16, 185, 129, 0.18)',
  'rgba(76, 29, 149, 0.32)',
];

function loadImage(src: string): HTMLImageElement {
  const img = new Image();
  img.decoding = 'async';
  img.src = src;
  return img;
}

function drawSpriteCell(
  ctx: CanvasRenderingContext2D,
  sheets: Record<CanvasSheetKey, HTMLImageElement>,
  cell: SpriteCell,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
): boolean {
  const img = sheets[cell.sheet as CanvasSheetKey];
  if (!img || !img.complete || img.naturalWidth <= 0) return false;
  const sw = img.naturalWidth / cell.cols;
  const sh = img.naturalHeight / cell.rows;
  ctx.drawImage(img, cell.col * sw, cell.row * sh, sw, sh, dx, dy, dw, dh);
  return true;
}

export function SkyGardenCanvas({
  garden,
  activeTier,
  selectedPlotIndex,
  visitingName,
  burstSignal,
  onSelectPlot,
  onAirshipClick,
}: SkyGardenCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({
    garden,
    activeTier,
    selectedPlotIndex,
    visitingName: visitingName ?? null,
  });
  stateRef.current = {
    garden,
    activeTier,
    selectedPlotIndex,
    visitingName: visitingName ?? null,
  };

  const particlesRef = useRef<Particle[]>([]);
  const weatherDropsRef = useRef<WeatherDrop[]>([]);
  const airshipBoxRef = useRef({ x: 0, y: 0, w: 0, h: 0 });
  const lastBurstSeqRef = useRef(0);

  // Trigger burst particles when an action happens
  useEffect(() => {
    if (!burstSignal || burstSignal.seq === lastBurstSeqRef.current) return;
    lastBurstSeqRef.current = burstSignal.seq;
    const canvas = canvasRef.current;
    const w = canvas ? canvas.clientWidth : 800;
    const h = canvas ? canvas.clientHeight : 500;

    let originX = w * 0.5;
    let originY = h * 0.52;
    if (burstSignal.kind === 'airship') {
      const box = airshipBoxRef.current;
      originX = box.x + box.w * 0.5 || w * 0.72;
      originY = box.y + box.h * 0.5 || h * 0.2;
    } else if (typeof burstSignal.plotIndex === 'number') {
      const slot = burstSignal.plotIndex % PLOTS_PER_TIER;
      const pt = PLOT_LAYOUT_NORM[slot];
      if (pt) {
        originX = pt.x * w;
        originY = pt.y * h - 18;
      }
    }

    const palette =
      burstSignal.kind === 'water'
        ? ['#38bdf8', '#7dd3fc', '#bae6fd']
        : burstSignal.kind === 'rare'
          ? ['#fde047', '#c084fc', '#38bdf8', '#f472b6']
          : burstSignal.kind === 'enhance'
            ? ['#facc15', '#34d399', '#ffffff']
            : burstSignal.kind === 'pest'
              ? ['#34d399', '#a3e635', '#fef08a']
              : ['#fde047', '#34d399', '#38bdf8'];

    for (let i = 0; i < 18; i += 1) {
      const angle = (Math.PI * 2 * i) / 18 + Math.random() * 0.35;
      const spd = 48 + Math.random() * 95;
      particlesRef.current.push({
        x: originX,
        y: originY,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 45,
        life: 0,
        maxLife: 0.75 + Math.random() * 0.45,
        color: palette[i % palette.length],
        size: 3 + Math.random() * 4,
      });
    }
    if (burstSignal.label) {
      particlesRef.current.push({
        x: originX,
        y: originY - 12,
        vx: 0,
        vy: -36,
        life: 0,
        maxLife: 1.25,
        color: '#fef08a',
        size: 13,
        text: burstSignal.label,
      });
    }
  }, [burstSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sheets: Record<CanvasSheetKey, HTMLImageElement> = {
      backdrop: loadImage(SKYGARDEN_ASSETS.backdrop),
      backdropSunset: loadImage(SKYGARDEN_ASSETS.backdropSunset),
      backdropCosmos: loadImage(SKYGARDEN_ASSETS.backdropCosmos),
      plantsA: loadImage(SKYGARDEN_ASSETS.plantsA),
      plantsB: loadImage(SKYGARDEN_ASSETS.plantsB),
      potsPets: loadImage(SKYGARDEN_ASSETS.potsPets),
      machinesProps: loadImage(SKYGARDEN_ASSETS.machinesProps),
      gemsToolsWeather: loadImage(SKYGARDEN_ASSETS.gemsToolsWeather),
    };

    if (weatherDropsRef.current.length === 0) {
      for (let i = 0; i < 36; i += 1) {
        weatherDropsRef.current.push({
          x: Math.random(),
          y: Math.random(),
          vx: 0.03 + Math.random() * 0.04,
          vy: 0.14 + Math.random() * 0.18,
          size: 2 + Math.random() * 3,
          phase: Math.random() * Math.PI * 2,
        });
      }
    }

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;
    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      if (!reducedMotion) elapsed += dt;

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cssW = Math.max(300, canvas.clientWidth || 720);
      const cssH = Math.max(220, canvas.clientHeight || 450);
      const targetW = Math.round(cssW * dpr);
      const targetH = Math.round(cssH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const {
        garden: g,
        activeTier: tier,
        selectedPlotIndex: selIdx,
        visitingName: visitName,
      } = stateRef.current;

      // 1. Layered biome panoramic backdrop with subtle sky drift
      const tierBg =
        tier >= 4
          ? sheets.backdropCosmos
          : tier >= 2
            ? sheets.backdropSunset
            : sheets.backdrop;
      const bg =
        tierBg.complete && tierBg.naturalWidth > 0 ? tierBg : sheets.backdrop;
      if (bg.complete && bg.naturalWidth > 0) {
        const driftX = Math.sin(elapsed * 0.18) * 8;
        ctx.drawImage(bg, -12 + driftX, -4, cssW + 24, cssH + 8);
      } else {
        const skyGrad = ctx.createLinearGradient(0, 0, 0, cssH);
        if (tier >= 4) {
          skyGrad.addColorStop(0, '#1e1b4b');
          skyGrad.addColorStop(0.6, '#4c1d95');
          skyGrad.addColorStop(1, '#312e81');
        } else if (tier >= 2) {
          skyGrad.addColorStop(0, '#9a3412');
          skyGrad.addColorStop(0.55, '#fb7185');
          skyGrad.addColorStop(1, '#fde68a');
        } else {
          skyGrad.addColorStop(0, '#0284c7');
          skyGrad.addColorStop(0.65, '#38bdf8');
          skyGrad.addColorStop(1, '#e0f2fe');
        }
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, cssW, cssH);
      }

      // Tier atmosphere & weather tint
      ctx.fillStyle = TIER_SKY_OVERLAY[tier] ?? TIER_SKY_OVERLAY[0];
      ctx.fillRect(0, 0, cssW, cssH);
      if (g.weather.id === 'rainy') {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
        ctx.fillRect(0, 0, cssW, cssH);
      } else if (g.weather.id === 'meteor_shower') {
        ctx.fillStyle = 'rgba(30, 27, 75, 0.36)';
        ctx.fillRect(0, 0, cssW, cssH);
      } else if (g.weather.id === 'crystal_mist') {
        ctx.fillStyle = 'rgba(186, 230, 253, 0.18)';
        ctx.fillRect(0, 0, cssW, cssH);
      }

      // 2. Beanstalk Elevator Vine on left edge
      const vineX = Math.max(22, cssW * 0.052);
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 10;
      ctx.beginPath();
      for (let y = 0; y <= cssH; y += 22) {
        const x = vineX + Math.sin(y * 0.045 + elapsed * 1.1) * 4;
        if (y === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      for (let t = 0; t < 6; t += 1) {
        const nodeY = cssH * (0.86 - t * 0.135);
        const unlocked = t < g.unlockedTiers;
        ctx.beginPath();
        ctx.arc(vineX, nodeY, t === tier ? 8 : 5.5, 0, Math.PI * 2);
        ctx.fillStyle =
          t === tier ? '#facc15' : unlocked ? '#34d399' : '#475569';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      // 3. Flying Airship in upper sky
      const airW = Math.min(126, cssW * 0.175);
      const airH = airW;
      const airX = cssW * 0.64 + Math.sin(elapsed * 0.55) * (cssW * 0.09);
      const airY = cssH * 0.04 + Math.cos(elapsed * 1.2) * 7;
      airshipBoxRef.current = { x: airX, y: airY, w: airW, h: airH };
      drawSpriteCell(ctx, sheets, PROP_SPRITES.airship, airX, airY, airW, airH);
      const doneCrates = g.airship.crates.filter((c) => c.fulfilled).length;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
      ctx.beginPath();
      ctx.roundRect(airX + airW * 0.15, airY + airH * 0.78, airW * 0.7, 20, 8);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Tàu #${g.airship.orderSeq} · ${doneCrates}/3`, airX + airW * 0.5, airY + airH * 0.78 + 14);

      // 4. Floating Cloud Island Platform
      const bobY = Math.sin(elapsed * 1.4) * 3.5;
      const islandW = cssW * 0.84;
      const islandH = cssH * 0.58;
      const islandX = cssW * 0.5 - islandW * 0.5 + 10;
      const islandY = cssH * 0.4 + bobY;

      // Soft drop shadow beneath cloud terrace
      ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
      ctx.beginPath();
      ctx.ellipse(cssW * 0.52, islandY + islandH * 0.88, islandW * 0.42, islandH * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();

      const drewPlatform = drawSpriteCell(
        ctx,
        sheets,
        PROP_SPRITES.cloud_platform,
        islandX,
        islandY,
        islandW,
        islandH,
      );
      if (!drewPlatform) {
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.ellipse(cssW * 0.52, islandY + islandH * 0.65, islandW * 0.44, islandH * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Render 8 Interactive Plot Pedestals on active cloud tier
      const plotSize = Math.min(84, Math.max(52, cssW * 0.105));
      const baseIndex = tier * PLOTS_PER_TIER;

      for (let slot = 0; slot < PLOTS_PER_TIER; slot += 1) {
        const plotIdx = baseIndex + slot;
        const pl: PlotState | undefined = g.plots[plotIdx];
        if (!pl) continue;
        const norm = PLOT_LAYOUT_NORM[slot];
        const cx = norm.x * cssW + 8;
        const cy = norm.y * cssH + bobY;
        const isSelected = plotIdx === selIdx;

        // Selection ring
        if (isSelected) {
          ctx.save();
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(cx, cy + plotSize * 0.26, plotSize * 0.56, plotSize * 0.23, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Pedestal shadow
        ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
        ctx.beginPath();
        ctx.ellipse(cx, cy + plotSize * 0.28, plotSize * 0.42, plotSize * 0.14, 0, 0, Math.PI * 2);
        ctx.fill();

        if (!pl.potId) {
          // Empty cloud pedestal waiting for a pot
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.ellipse(cx, cy + plotSize * 0.2, plotSize * 0.36, plotSize * 0.16, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#0f172a';
          ctx.font = 'bold 11px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`+${slot + 1}`, cx, cy + plotSize * 0.24);
          continue;
        }

        // Pot enhancement aura (+1..+10)
        if (pl.potLevel > 0) {
          const glowR = plotSize * (0.48 + Math.sin(elapsed * 3 + slot) * 0.04);
          const auraGrad = ctx.createRadialGradient(cx, cy + 4, 4, cx, cy + 4, glowR);
          auraGrad.addColorStop(
            0,
            pl.potLevel >= 7
              ? 'rgba(192, 132, 252, 0.6)'
              : pl.potLevel >= 4
                ? 'rgba(56, 189, 248, 0.55)'
                : 'rgba(250, 204, 21, 0.48)',
          );
          auraGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = auraGrad;
          ctx.beginPath();
          ctx.arc(cx, cy + 4, glowR, 0, Math.PI * 2);
          ctx.fill();
        }

        // Draw Magic Pot sprite
        const potSpec = POT_BY_ID[pl.potId];
        if (potSpec) {
          drawSpriteCell(
            ctx,
            sheets,
            potSpec.sprite,
            cx - plotSize * 0.44,
            cy - plotSize * 0.18,
            plotSize * 0.88,
            plotSize * 0.62,
          );
        }

        // Gem inlay jewel on pot rim
        if (pl.gemId && GEM_BY_ID[pl.gemId]) {
          ctx.fillStyle = GEM_BY_ID[pl.gemId].colorHex;
          ctx.beginPath();
          ctx.arc(cx + plotSize * 0.26, cy + plotSize * 0.18, 5.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }

        // +Level badge on pot
        if (pl.potLevel > 0) {
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.roundRect(cx - plotSize * 0.46, cy + plotSize * 0.08, 28, 16, 6);
          ctx.fill();
          ctx.fillStyle = '#fde047';
          ctx.font = 'bold 10px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`+${pl.potLevel}`, cx - plotSize * 0.46 + 14, cy + plotSize * 0.08 + 11.5);
        }

        // Draw Plant across 4 morphological stages
        if (pl.plantId && PLANT_BY_ID[pl.plantId]) {
          const plantSpec = PLANT_BY_ID[pl.plantId];
          const stage = growthStage(pl.progress);
          const sway = Math.sin(elapsed * 2.4 + slot * 0.9) * (stage >= 2 ? 2.8 : 1.2);
          const scaleByStage = [0.34, 0.56, 0.78, 1.04][stage];
          const pw = plotSize * 0.92 * scaleByStage;
          const ph = plotSize * 0.92 * scaleByStage;

          // Mutation halo when ripe & mutated
          if (pl.progress >= PROGRESS_MAX && pl.mutation !== 'none') {
            const mColor =
              pl.mutation === 'nebula'
                ? 'rgba(192, 132, 252, 0.65)'
                : pl.mutation === 'crystal'
                  ? 'rgba(56, 189, 248, 0.65)'
                  : 'rgba(250, 204, 21, 0.65)';
            const mGrad = ctx.createRadialGradient(
              cx,
              cy - ph * 0.45,
              4,
              cx,
              cy - ph * 0.45,
              plotSize * 0.62,
            );
            mGrad.addColorStop(0, mColor);
            mGrad.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = mGrad;
            ctx.beginPath();
            ctx.arc(cx, cy - ph * 0.45, plotSize * 0.62, 0, Math.PI * 2);
            ctx.fill();
          }

          if (stage === 0) {
            // Seed mound + tiny emerald shoot
            ctx.fillStyle = '#78350f';
            ctx.beginPath();
            ctx.ellipse(cx, cy - 5, 11, 5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#22c55e';
            ctx.beginPath();
            ctx.ellipse(cx - 3 + sway * 0.3, cy - 11, 5, 3, -0.5, 0, Math.PI * 2);
            ctx.ellipse(cx + 3 + sway * 0.3, cy - 12, 5, 3, 0.5, 0, Math.PI * 2);
            ctx.fill();
          } else {
            drawSpriteCell(
              ctx,
              sheets,
              plantSpec.sprite,
              cx - pw * 0.5 + sway,
              cy - ph * 0.88,
              pw,
              ph,
            );
          }

          // Progress bar OR ripe pulse badge
          if (pl.progress >= PROGRESS_MAX) {
            const pulseY = cy - ph * 0.92 - Math.abs(Math.sin(elapsed * 4 + slot)) * 5;
            ctx.fillStyle =
              pl.mutation === 'nebula'
                ? '#9333ea'
                : pl.mutation === 'crystal'
                  ? '#0284c7'
                  : '#059669';
            ctx.beginPath();
            ctx.roundRect(cx - 24, pulseY - 12, 48, 17, 8);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 10px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(
              pl.mutation === 'none' ? 'CHÍN!' : pl.mutation.toUpperCase(),
              cx,
              pulseY,
            );
          } else {
            const barW = plotSize * 0.68;
            const pct = Math.min(1, pl.progress / PROGRESS_MAX);
            ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
            ctx.beginPath();
            ctx.roundRect(cx - barW / 2, cy + plotSize * 0.32, barW, 6, 3);
            ctx.fill();
            ctx.fillStyle = pl.watered ? '#38bdf8' : '#34d399';
            ctx.beginPath();
            ctx.roundRect(cx - barW / 2, cy + plotSize * 0.32, barW * pct, 6, 3);
            ctx.fill();
          }

          // Watered droplet cue
          if (pl.watered && pl.progress < PROGRESS_MAX) {
            ctx.fillStyle = '#38bdf8';
            ctx.beginPath();
            ctx.arc(cx + plotSize * 0.32, cy - 16, 4.5, 0, Math.PI * 2);
            ctx.fill();
          }

          // Pest overlay (buzzing bug or swooping crow)
          if (pl.pest !== 'none') {
            const px = cx + Math.cos(elapsed * 5 + slot) * 14;
            const py = cy - plotSize * 0.56 + Math.sin(elapsed * 6 + slot) * 6;
            ctx.fillStyle = pl.pest === 'crow' ? '#1e1b4b' : '#dc2626';
            ctx.beginPath();
            ctx.arc(px, py, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fef08a';
            ctx.font = 'bold 10px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(pl.pest === 'crow' ? 'QUẠ' : 'SÂU', px, py + 3.5);
          }
        }
      }

      // 6. Patrolling Guardian Pet sprite
      const activePet = PET_BY_ID[g.activePetId];
      if (activePet) {
        const petX = cssW * 0.5 + Math.sin(elapsed * 0.7) * (cssW * 0.24);
        const petY = cssH * 0.8 + Math.abs(Math.sin(elapsed * 4.5)) * -6 + bobY;
        const petSize = Math.min(68, cssW * 0.088);
        drawSpriteCell(
          ctx,
          sheets,
          activePet.sprite,
          petX - petSize / 2,
          petY - petSize / 2,
          petSize,
          petSize,
        );
      }

      // 7. Live Weather Particle System
      for (const drop of weatherDropsRef.current) {
        if (!reducedMotion) {
          if (g.weather.id === 'rainy') {
            drop.y = (drop.y + dt * 0.85) % 1;
            drop.x = (drop.x - dt * 0.14 + 1) % 1;
          } else if (g.weather.id === 'meteor_shower') {
            drop.y = (drop.y + dt * 0.55) % 1;
            drop.x = (drop.x + dt * 0.45) % 1;
          } else {
            drop.y = (drop.y + Math.sin(elapsed + drop.phase) * dt * 0.05 + 1) % 1;
            drop.x = (drop.x + dt * 0.025) % 1;
          }
        }
        const px = drop.x * cssW;
        const py = drop.y * cssH;
        if (g.weather.id === 'rainy') {
          ctx.strokeStyle = 'rgba(186, 230, 253, 0.7)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px - 5, py + 14);
          ctx.stroke();
        } else if (g.weather.id === 'meteor_shower') {
          ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px - 18, py - 14);
          ctx.stroke();
        } else if (g.weather.id === 'crystal_mist') {
          ctx.fillStyle = 'rgba(224, 242, 254, 0.72)';
          ctx.beginPath();
          ctx.arc(px, py, drop.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Sunny golden motes & butterflies
          ctx.fillStyle = 'rgba(254, 240, 138, 0.65)';
          ctx.beginPath();
          ctx.arc(px, py, drop.size * 0.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 8. Action burst particles (coins, sparkles, floating XP labels)
      const nextParticles: Particle[] = [];
      for (const p of particlesRef.current) {
        p.life += dt;
        if (p.life >= p.maxLife) continue;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (!p.text) p.vy += 150 * dt;
        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        if (p.text) {
          ctx.fillStyle = '#0f172a';
          ctx.font = 'bold 13px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(p.text, p.x + 1, p.y + 1);
          ctx.fillStyle = p.color;
          ctx.fillText(p.text, p.x, p.y);
        } else {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        nextParticles.push(p);
      }
      particlesRef.current = nextParticles;

      // 9. Top-left HUD tag on canvas (Painted Weather sprite + Tier + Visiting badge)
      const tierSpec = TIER_CATALOG[tier] ?? TIER_CATALOG[0];
      const weatherSpec = WEATHER_CATALOG[g.weather.id] ?? WEATHER_CATALOG.sunny;
      ctx.fillStyle = 'rgba(8, 28, 46, 0.86)';
      ctx.beginPath();
      ctx.roundRect(14, 12, visitName ? 300 : 264, 42, 12);
      ctx.fill();
      drawSpriteCell(ctx, sheets, weatherSpec.sprite, 20, 17, 32, 32);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(
        visitName
          ? `Thăm vườn: ${visitName} · Tầng ${tier + 1}`
          : `Tầng ${tier + 1}: ${tierSpec.nameVi}`,
        58,
        30,
      );
      ctx.fillStyle = '#7dd3fc';
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.fillText(
        `${g.weather.nameVi} (Tốc ${Math.round(g.weather.speedBps / 100)}%, Đột biến +${(g.weather.mutBonusBps / 100).toFixed(1)}%)`,
        58,
        45,
      );

      ctx.restore();
      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Check Airship click first
    const ab = airshipBoxRef.current;
    if (
      onAirshipClick &&
      x >= ab.x &&
      x <= ab.x + ab.w &&
      y >= ab.y &&
      y <= ab.y + ab.h
    ) {
      onAirshipClick();
      return;
    }

    // Nearest plot hit test
    let bestSlot = -1;
    let bestDist = 74;
    for (let slot = 0; slot < PLOTS_PER_TIER; slot += 1) {
      const norm = PLOT_LAYOUT_NORM[slot];
      const px = norm.x * rect.width + 8;
      const py = norm.y * rect.height;
      const d = Math.hypot(x - px, y - py);
      if (d < bestDist) {
        bestDist = d;
        bestSlot = slot;
      }
    }
    if (bestSlot >= 0) {
      onSelectPlot(activeTier * PLOTS_PER_TIER + bestSlot);
    }
  };

  return (
    <div className="sg-canvas-wrap">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        aria-label="Khu Vườn Trên Mây 60fps"
        className="sg-canvas-el"
      />
    </div>
  );
}
