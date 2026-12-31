'use client';

import React, { useEffect, useMemo, useRef } from 'react';

import { PLANT_BY_ID, POT_BY_ID } from '@/lib/minigame/skygarden/catalog';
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

import type { BurstKind, HudTargetKey, HudTargetRectMap } from './skyEffects';
import type { SceneInsets } from './skyLayout';
import { buildSceneModel, SKY_STAGE_ASSETS } from './skyModel';
import { type SwipeMode, SkyStage } from './skyStage';

export type SkyGardenBurstKind = BurstKind;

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
  /** Null while visiting another garden, where the airship and the merchant do not appear. */
  visitorName: string | null;
  canSwipe: boolean;
  sheetOpen: boolean;
  insets: SceneInsets;
  burstSignal?: SkyGardenBurstSignal | null;
  getHudTargets: () => HudTargetRectMap;
  onHudOrbArrive?: (key: HudTargetKey) => void;
  onPlotTap: (anchor: PlotTapAnchor) => void;
  onPlotHold: (anchor: PlotTapAnchor) => void;
  onSwipeBatch: (mode: SwipeMode, plotIndices: number[]) => void;
  onTierSwipe: (direction: 1 | -1) => void;
  onDecorPadClick: (slot: number) => void;
  onAirshipClick: () => void;
  onVisitorClick: () => void;
  onPetClick: () => void;
  onSkyClick: () => void;
}

function describePlot(garden: SkyGardenState, index: number): string {
  const p = garden.plots[index];
  const name = `Ô ${(index % PLOTS_PER_TIER) + 1}`;
  if (!p?.potId) return `${name}: chưa có chậu`;
  const pot = POT_BY_ID[p.potId]?.nameVi ?? 'Chậu';
  if (!p.plantId) return `${name}: ${pot}, trống`;
  const plant = PLANT_BY_ID[p.plantId]?.nameVi ?? 'Cây';
  if (p.pest !== 'none') return `${name}: ${plant} đang bị ${p.pest === 'crow' ? 'quạ' : 'sâu'} phá`;
  if (p.progress >= PROGRESS_MAX) return `${name}: ${plant} đã chín`;
  return `${name}: ${plant}, lớn ${Math.floor(p.progress / 100)}%${p.watered ? '' : ', cần tưới'}`;
}

export function SkyGardenCanvas(props: SkyGardenCanvasProps) {
  const { garden, activeTier, selectedPlotIndex, visitorName, canSwipe, sheetOpen, insets, burstSignal } = props;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<SkyStage | null>(null);
  const model = useMemo(
    () => buildSceneModel(garden, activeTier, visitorName),
    [garden, activeTier, visitorName],
  );
  const base = activeTier * PLOTS_PER_TIER;
  const selectedSlot =
    Math.floor(selectedPlotIndex / PLOTS_PER_TIER) === activeTier ? selectedPlotIndex - base : -1;

  const anchor = (slot: number, x: number, y: number): PlotTapAnchor => {
    const layout = stageRef.current?.scene.layout;
    return { plotIndex: base + slot, x, y, canvasW: layout?.w ?? 390, canvasH: layout?.h ?? 640 };
  };

  useEffect(() => {
    if (!canvasRef.current) return;
    const stage = new SkyStage(canvasRef.current, SKY_STAGE_ASSETS, 2);
    stageRef.current = stage;
    return () => {
      stage.destroy();
      stageRef.current = null;
    };
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    stage.handlers = {
      onPlotTap: (slot, x, y) => props.onPlotTap(anchor(slot, x, y)),
      onPlotHold: (slot, x, y) => props.onPlotHold(anchor(slot, x, y)),
      onSwipe: (mode, slots) => props.onSwipeBatch(mode, slots.map((s) => base + s)),
      onSwipeStep: (mode, count) => {
        if (mode === 'harvest') playSkyGardenHarvestCombo(count - 1);
        else playSkyGardenSfx('swipe_tick');
      },
      onTierSwipe: props.onTierSwipe,
      onDecorTap: props.onDecorPadClick,
      onAirshipTap: props.onAirshipClick,
      onVisitorTap: props.onVisitorClick,
      onPetTap: () => {
        playSkyGardenSfx('pet_chirp');
        props.onPetClick();
      },
      onSkyTap: props.onSkyClick,
      onHudArrive: props.onHudOrbArrive,
      getHudTargets: props.getHudTargets,
    };
  });

  useEffect(() => {
    stageRef.current?.update({ model, selectedSlot, canSwipe, sheetOpen, insets });
  }, [model, selectedSlot, canSwipe, sheetOpen, insets]);

  const lastSeqRef = useRef(0);
  useEffect(() => {
    if (!burstSignal || burstSignal.seq === lastSeqRef.current) return;
    lastSeqRef.current = burstSignal.seq;
    const plots =
      burstSignal.plotIndices ??
      (typeof burstSignal.plotIndex === 'number' ? [burstSignal.plotIndex] : undefined);
    const here = plots?.filter((i) => i >= base && i < base + PLOTS_PER_TIER).map((i) => i - base);
    if (plots?.length && !here?.length) return;
    stageRef.current?.burst({
      kind: burstSignal.kind,
      slots: here,
      decorSlot: burstSignal.decorSlot,
      label: burstSignal.label,
      crop: burstSignal.cropSprite,
    });
  }, [base, burstSignal]);

  const openPlot = (slot: number, hold: boolean) => {
    const spot = stageRef.current?.scene.plotPoint(slot) ?? { x: 0, y: 0 };
    (hold ? props.onPlotHold : props.onPlotTap)(anchor(slot, spot.x, spot.y));
  };

  return (
    <div className="sg-canvas-wrap">
      <canvas ref={canvasRef} aria-hidden="true" className="sg-canvas-el" />
      {/* The same eight plots for keyboards and screen readers. */}
      <div role="group" aria-label={`Các chậu cây ở tầng ${activeTier + 1}`} className="sg-plot-keys">
        {model.plots.map((_, slot) => (
          <button
            key={slot}
            type="button"
            onFocus={(e) => {
              if (e.currentTarget.matches(':focus-visible')) stageRef.current?.focus(slot);
            }}
            onBlur={() => stageRef.current?.focus(-1)}
            onClick={() => openPlot(slot, false)}
            onKeyDown={(e) => {
              if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey) || e.key === 'm') {
                e.preventDefault();
                openPlot(slot, true);
                return;
              }
              const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 4, ArrowUp: -4 }[e.key];
              if (!step) return;
              e.preventDefault();
              const all = e.currentTarget.parentElement?.querySelectorAll('button');
              all?.[(slot + step + PLOTS_PER_TIER) % PLOTS_PER_TIER]?.focus();
            }}
          >
            {describePlot(garden, base + slot)}
          </button>
        ))}
      </div>
    </div>
  );
}
