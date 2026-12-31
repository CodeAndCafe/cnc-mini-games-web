'use client';

import React, { useEffect, useRef } from 'react';

import {
  SKYGARDEN_ASSETS,
  SKYGARDEN_SHEET_URLS,
} from '@/lib/minigame/skygarden/catalog';
import {
  playSkyGardenHarvestCombo,
  playSkyGardenSfx,
} from '@/lib/minigame/skygarden/soundFx';
import {
  type SkyGardenState,
  type SpriteCell,
  PLOTS_PER_TIER,
  PROGRESS_MAX,
} from '@/lib/minigame/skygarden/types';

import {
  type CanvasAssetCache,
  type CanvasHitBoxes,
  drawL0SkyDome,
  drawL1FarClouds,
  drawL2VerticalTowerNeighbors,
  drawL3BeanstalkVine,
  drawL4AirshipAndVisitor,
} from '@/components/minigame/skygarden/SkyGardenCanvasLayers';
import {
  drawL5CloudIslandAndPlots,
  drawL6PetsAndWeather,
  drawL7VfxAndSwipe,
} from '@/components/minigame/skygarden/SkyGardenCanvasWorldLayer';
import {
  type HudTargetKey,
  type HudTargetRectMap,
  PLOT_LAYOUT_NORM,
  SkyGardenVfxPool,
} from '@/components/minigame/skygarden/SkyGardenVfxPool';

export type SkyGardenBurstKind =
  | 'harvest'
  | 'water'
  | 'pest'
  | 'enhance'
  | 'enhance_fail'
  | 'airship'
  | 'rare'
  | 'prism'
  | 'plant'
  | 'decor'
  | 'booster';

export interface SkyGardenBurstSignal {
  seq: number;
  plotIndex?: number;
  plotIndices?: number[];
  decorSlot?: number;
  kind: SkyGardenBurstKind;
  label?: string;
  cropSprite?: SpriteCell;
}

export interface PlotTapAnchor {
  plotIndex: number;
  x: number;
  y: number;
  canvasW: number;
  canvasH: number;
}

export interface SkyGardenCanvasProps {
  garden: SkyGardenState;
  activeTier: number;
  selectedPlotIndex: number;
  visitingName?: string | null;
  visitorName: string;
  canUnlockNextTier: boolean;
  hasObjectiveRibbon?: boolean;
  mobileSheetOpen: boolean;
  burstSignal?: SkyGardenBurstSignal | null;
  getHudTargets: () => HudTargetRectMap;
  onHudOrbArrive?: (key: HudTargetKey) => void;
  onPlotTap: (anchor: PlotTapAnchor) => void;
  onSwipeBatch: (
    mode: 'harvest' | 'water' | 'plant',
    plotIndices: number[],
  ) => void;
  onDecorPadClick?: (slot: number) => void;
  onAirshipClick?: () => void;
  onVisitorClick?: () => void;
  onUnlockBlossomClick?: () => void;
  onPetClick?: () => void;
  onSkyClick?: () => void;
}

function loadImg(src: string): HTMLImageElement {
  const img = new Image();
  img.decoding = 'async';
  img.src = src;
  return img;
}

function createAssetCache(): CanvasAssetCache {
  return {
    backdrop: loadImg(SKYGARDEN_ASSETS.backdrop),
    backdropSunset: loadImg(SKYGARDEN_ASSETS.backdropSunset),
    backdropSakura: loadImg(SKYGARDEN_ASSETS.backdropSakura),
    backdropStorm: loadImg(SKYGARDEN_ASSETS.backdropStorm),
    backdropAurora: loadImg(SKYGARDEN_ASSETS.backdropAurora),
    backdropCosmos: loadImg(SKYGARDEN_ASSETS.backdropCosmos),
    plantsA: loadImg(SKYGARDEN_SHEET_URLS.plantsA),
    plantsB: loadImg(SKYGARDEN_SHEET_URLS.plantsB),
    plantsC: loadImg(SKYGARDEN_SHEET_URLS.plantsC),
    potsPets: loadImg(SKYGARDEN_SHEET_URLS.potsPets),
    potsPetsB: loadImg(SKYGARDEN_SHEET_URLS.potsPetsB),
    machinesProps: loadImg(SKYGARDEN_SHEET_URLS.machinesProps),
    products: loadImg(SKYGARDEN_SHEET_URLS.products),
    gemsToolsWeather: loadImg(SKYGARDEN_SHEET_URLS.gemsToolsWeather),
    npcsModes: loadImg(SKYGARDEN_SHEET_URLS.npcsModes),
    decors: loadImg(SKYGARDEN_SHEET_URLS.decors),
    boostersWeather: loadImg(SKYGARDEN_SHEET_URLS.boostersWeather),
    workshopExp: loadImg(SKYGARDEN_SHEET_URLS.workshopExp),
    campaignProps: loadImg(SKYGARDEN_SHEET_URLS.campaignProps),
  };
}

export function SkyGardenCanvas({
  garden,
  activeTier,
  selectedPlotIndex,
  visitingName,
  visitorName,
  canUnlockNextTier,
  hasObjectiveRibbon = false,
  mobileSheetOpen,
  burstSignal,
  getHudTargets,
  onHudOrbArrive,
  onPlotTap,
  onSwipeBatch,
  onDecorPadClick,
  onAirshipClick,
  onVisitorClick,
  onUnlockBlossomClick,
  onPetClick,
  onSkyClick,
}: SkyGardenCanvasProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const poolRef = useRef<SkyGardenVfxPool | null>(null);
  if (!poolRef.current) poolRef.current = new SkyGardenVfxPool();

  const hitBoxesRef = useRef<CanvasHitBoxes>({
    airship: { x: 0, y: 0, w: 0, h: 0 },
    visitor: { x: 0, y: 0, w: 0, h: 0 },
    pet: { x: 0, y: 0, r: 0 },
    unlockBlossom: null,
    decorPads: [],
    plots: [],
  });

  // 420ms easeOutCubic floor elevator camera pan state
  const prevTierRef = useRef(activeTier);
  const camAnimRef = useRef({ active: false, fromY: 0, t: 1, dur: 0.42 });
  const sheetOffsetRef = useRef(0);

  useEffect(() => {
    if (prevTierRef.current !== activeTier) {
      const goingUp = activeTier > prevTierRef.current;
      prevTierRef.current = activeTier;
      camAnimRef.current = {
        active: true,
        fromY: goingUp ? -115 : 115,
        t: 0,
        dur: 0.42,
      };
    }
  }, [activeTier]);

  const propsRef = useRef({
    garden,
    activeTier,
    selectedPlotIndex,
    isVisiting: Boolean(visitingName),
    visitorName,
    canUnlockNextTier,
    hasObjectiveRibbon,
    mobileSheetOpen,
    getHudTargets,
    onHudOrbArrive,
  });
  propsRef.current = {
    garden,
    activeTier,
    selectedPlotIndex,
    isVisiting: Boolean(visitingName),
    visitorName,
    canUnlockNextTier,
    hasObjectiveRibbon,
    mobileSheetOpen,
    getHudTargets,
    onHudOrbArrive,
  };

  // Trigger VFX bursts & Bezier flying HUD trails when burstSignal changes
  const lastBurstSeqRef = useRef(0);
  useEffect(() => {
    if (!burstSignal || burstSignal.seq === lastBurstSeqRef.current) return;
    lastBurstSeqRef.current = burstSignal.seq;
    const pool = poolRef.current;
    const canvas = canvasRef.current;
    if (!pool || !canvas) return;

    const cssW = canvas.clientWidth || 800;
    const cssH = canvas.clientHeight || 520;
    const targets = propsRef.current.getHudTargets();
    const hb = hitBoxesRef.current;

    const findPlotXY = (idx: number): { x: number; y: number } => {
      const hit = hb.plots.find((p) => p.plotIndex === idx);
      if (hit) return { x: hit.x, y: hit.y };
      const slot = idx % PLOTS_PER_TIER;
      const pt = PLOT_LAYOUT_NORM[slot] ?? { x: 0.5, y: 0.6 };
      return { x: pt.x * cssW, y: pt.y * cssH - 16 };
    };

    if (burstSignal.kind === 'airship') {
      const ab = hb.airship;
      const ax = ab.w > 0 ? ab.x + ab.w * 0.5 : cssW * 0.76;
      const ay = ab.h > 0 ? ab.y + ab.h * 0.45 : cssH * 0.2;
      pool.spawnBurst('airship', ax, ay, targets, cssW, burstSignal.label);
      return;
    }

    if (typeof burstSignal.decorSlot === 'number') {
      const pad = hb.decorPads.find((d) => d.slot === burstSignal.decorSlot);
      const dx = pad ? pad.x : cssW * 0.5;
      const dy = pad ? pad.y : cssH * 0.42;
      pool.spawnBurst('decor', dx, dy, targets, cssW, burstSignal.label);
      return;
    }

    if (burstSignal.plotIndices && burstSignal.plotIndices.length > 0) {
      burstSignal.plotIndices.slice(0, 8).forEach((pIdx, i) => {
        const { x, y } = findPlotXY(pIdx);
        const lbl = i === 0 ? burstSignal.label : undefined;
        pool.spawnBurst(
          burstSignal.kind,
          x,
          y,
          targets,
          cssW,
          lbl,
          i === 0 ? burstSignal.cropSprite : undefined,
        );
      });
      return;
    }

    if (typeof burstSignal.plotIndex === 'number') {
      const { x, y } = findPlotXY(burstSignal.plotIndex);
      pool.spawnBurst(
        burstSignal.kind,
        x,
        y,
        targets,
        cssW,
        burstSignal.label,
        burstSignal.cropSprite,
      );
      return;
    }

    pool.spawnBurst(
      burstSignal.kind,
      cssW * 0.5,
      cssH * 0.52,
      targets,
      cssW,
      burstSignal.label,
      burstSignal.cropSprite,
    );
  }, [burstSignal]);

  // Unified 60fps render loop with ResizeObserver, Adaptive DPR & document.hidden pause
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap || typeof window === 'undefined') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sheets = createAssetCache();
    const pool = poolRef.current;
    if (!pool) return;
    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let cssW = Math.max(300, wrap.clientWidth || 720);
    let cssH = Math.max(240, wrap.clientHeight || 480);

    const syncCanvasSize = () => {
      cssW = Math.max(300, wrap.clientWidth || 720);
      cssH = Math.max(240, wrap.clientHeight || 480);
      const maxDpr = cssW <= 768 ? 1.5 : 2;
      const dpr = Math.min(maxDpr, window.devicePixelRatio || 1);
      const tw = Math.round(cssW * dpr);
      const th = Math.round(cssH * dpr);
      if (canvas.width !== tw || canvas.height !== th) {
        canvas.width = tw;
        canvas.height = th;
      }
      return dpr;
    };

    let currentDpr = syncCanvasSize();
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            currentDpr = syncCanvasSize();
          })
        : null;
    ro?.observe(wrap);

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;
    let paused = document.hidden;

    const render = (now: number) => {
      if (paused) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      if (!reducedMotion) elapsed += dt;

      const p = propsRef.current;

      // Update 420ms easeOutCubic elevator camera pan
      let cameraY = 0;
      const cam = camAnimRef.current;
      if (cam.active && !reducedMotion) {
        cam.t = Math.min(1, cam.t + dt / cam.dur);
        const ease = 1 - Math.pow(1 - cam.t, 3);
        cameraY = cam.fromY * (1 - ease);
        if (cam.t >= 1) cam.active = false;
      }

      // Smooth upward pan when mobile bottom sheet is open so pots stay visible
      const targetSheetOffset = p.mobileSheetOpen && cssW <= 900 ? -cssH * 0.14 : 0;
      sheetOffsetRef.current += (targetSheetOffset - sheetOffsetRef.current) * Math.min(1, dt * 10);

      pool.step(dt, p.garden, p.activeTier, reducedMotion, p.onHudOrbArrive);

      ctx.save();
      ctx.setTransform(currentDpr, 0, 0, currentDpr, 0, 0);

      const rc = {
        ctx,
        sheets,
        pool,
        garden: p.garden,
        activeTier: p.activeTier,
        selectedPlotIndex: p.selectedPlotIndex,
        cssW,
        cssH,
        elapsed,
        dt,
        cameraY,
        sheetOffsetY: sheetOffsetRef.current,
        reducedMotion,
        isVisiting: p.isVisiting,
        canUnlockNextTier: p.canUnlockNextTier,
        hasObjectiveRibbon: p.hasObjectiveRibbon,
        visitorName: p.visitorName,
        hitBoxes: hitBoxesRef.current,
      };

      drawL0SkyDome(rc);
      drawL1FarClouds(rc);
      drawL2VerticalTowerNeighbors(rc);
      drawL3BeanstalkVine(rc);
      drawL4AirshipAndVisitor(rc);
      drawL5CloudIslandAndPlots(rc);
      drawL6PetsAndWeather(rc);
      drawL7VfxAndSwipe(rc);

      ctx.restore();
      rafId = window.requestAnimationFrame(render);
    };

    const onVisibility = () => {
      paused = document.hidden;
      if (!paused) {
        lastTs = performance.now();
        rafId = window.requestAnimationFrame(render);
      } else {
        window.cancelAnimationFrame(rafId);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibility);
      ro?.disconnect();
    };
  }, []);

  // Pointer & Hold-Drag Swipe-Harvest / Swipe-Water / Swipe-Sow state
  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    swiping: boolean;
    swipeMode: 'harvest' | 'water' | 'plant' | null;
    swipedPlots: number[];
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    swiping: false,
    swipeMode: null,
    swipedPlots: [],
  });

  const findPlotAt = (x: number, y: number) => {
    let best: { plotIndex: number; x: number; y: number } | null = null;
    let bestDist = 66;
    for (const pl of hitBoxesRef.current.plots) {
      const d = Math.hypot(x - pl.x, y - pl.y);
      if (d < Math.max(pl.r, 42) && d < bestDist) {
        bestDist = d;
        best = pl;
      }
    }
    return best;
  };

  const tryCollectSwipePlot = (plotIndex: number) => {
    const d = dragRef.current;
    if (d.swipedPlots.includes(plotIndex)) return;
    const pl = propsRef.current.garden.plots[plotIndex];
    if (!pl) return;

    const isRipe = Boolean(pl.plantId && pl.progress >= PROGRESS_MAX);
    const isDry = Boolean(pl.plantId && !pl.watered && pl.progress < PROGRESS_MAX);
    const isEmptyPot = Boolean(pl.potId && !pl.plantId);

    if (!d.swipeMode) {
      if (isRipe) d.swipeMode = 'harvest';
      else if (isDry) d.swipeMode = 'water';
      else if (isEmptyPot) d.swipeMode = 'plant';
      else return;
    }

    const matches =
      (d.swipeMode === 'harvest' && isRipe) ||
      (d.swipeMode === 'water' && isDry) ||
      (d.swipeMode === 'plant' && isEmptyPot);
    if (!matches) return;

    d.swipedPlots.push(plotIndex);
    if (d.swipeMode === 'harvest') {
      playSkyGardenHarvestCombo(d.swipedPlots.length - 1);
    } else {
      playSkyGardenSfx('swipe_tick');
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: x,
      startY: y,
      swiping: false,
      swipeMode: null,
      swipedPlots: [],
    };
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer tests
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId || propsRef.current.isVisiting) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (!d.swiping && Math.hypot(x - d.startX, y - d.startY) > 14) {
      d.swiping = true;
      const startPlot = findPlotAt(d.startX, d.startY);
      if (startPlot) tryCollectSwipePlot(startPlot.plotIndex);
    }
    if (d.swiping) {
      poolRef.current?.addSwipePoint(x, y);
      const hit = findPlotAt(x, y);
      if (hit) tryCollectSwipePlot(hit.plotIndex);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;
    d.active = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }

    if (d.swiping) {
      if (d.swipeMode && d.swipedPlots.length > 0) {
        onSwipeBatch(d.swipeMode, [...d.swipedPlots]);
      }
      return;
    }

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const hb = hitBoxesRef.current;

    // 1. Unlock Beanstalk Blossom
    if (
      hb.unlockBlossom &&
      onUnlockBlossomClick &&
      Math.hypot(x - hb.unlockBlossom.x, y - hb.unlockBlossom.y) <= hb.unlockBlossom.r
    ) {
      onUnlockBlossomClick();
      return;
    }

    // 2. Airship
    const ab = hb.airship;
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

    // 3. Visiting Sky Merchant Balloon
    const vb = hb.visitor;
    if (
      onVisitorClick &&
      vb.w > 0 &&
      x >= vb.x &&
      x <= vb.x + vb.w &&
      y >= vb.y &&
      y <= vb.y + vb.h
    ) {
      onVisitorClick();
      return;
    }

    // 4. Active Pet tap-to-pet
    if (hb.pet.r > 0 && Math.hypot(x - hb.pet.x, y - hb.pet.y) <= hb.pet.r) {
      poolRef.current?.petTapped();
      playSkyGardenSfx('pet_chirp');
      onPetClick?.();
      return;
    }

    // 5. Plots
    const plotHit = findPlotAt(x, y);
    if (plotHit) {
      onPlotTap({
        plotIndex: plotHit.plotIndex,
        x: plotHit.x,
        y: plotHit.y,
        canvasW: rect.width,
        canvasH: rect.height,
      });
      return;
    }

    // 6. 3 Scenic Decor Pads
    for (const pad of hb.decorPads) {
      if (Math.hypot(x - pad.x, y - pad.y) <= pad.r) {
        onDecorPadClick?.(pad.slot);
        return;
      }
    }

    // 7. Empty sky tap closes open Radial Wheel
    onSkyClick?.();
  };

  return (
    <div ref={wrapRef} className="sg-canvas-wrap">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          dragRef.current.active = false;
        }}
        aria-label="Khu Vườn Trên Mây 60fps"
        className="sg-canvas-el"
      />
    </div>
  );
}
