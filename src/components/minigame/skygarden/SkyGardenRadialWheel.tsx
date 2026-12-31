'use client';

import { Info, Sparkles, X } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import {
  BOOSTER_BY_ID,
  enhancePotCost,
  enhanceSuccessBps,
  GEM_BY_ID,
  GEM_CATALOG,
  GUIDE_STEP_SPRITES,
  mutationLabelVi,
  PLANT_BY_ID,
  PLANT_CATALOG,
  POT_BY_ID,
  POT_CATALOG,
  TOOL_SPRITES,
} from '@/lib/minigame/skygarden/catalog';
import { computeFloorBuffs, plotModifiers } from '@/lib/minigame/skygarden/engine';
import {
  type GardenActionPayload,
  type SkyGardenState,
  type SpriteCell,
  MAX_POT_LEVEL,
  PLOTS_PER_TIER,
  PROGRESS_MAX,
} from '@/lib/minigame/skygarden/types';

import type { PlotTapAnchor } from '@/components/minigame/skygarden/SkyGardenCanvas';
import {
  SkyGardenPlotBadge,
  SkyGardenSprite,
} from '@/components/minigame/skygarden/SkyGardenSprite';

export interface SkyGardenRadialWheelProps {
  anchor: PlotTapAnchor;
  garden: SkyGardenState;
  selectedSeedId: string;
  busy: boolean;
  onSelectSeed: (plantId: string) => void;
  onAction: (payload: GardenActionPayload) => void;
  onOpenShopSubTab: (sub: 'seeds' | 'pots' | 'gems' | 'boosters') => void;
  onClose: () => void;
}

interface RadialOption {
  id: string;
  label: string;
  sub?: string;
  sprite?: SpriteCell;
  icon?: React.ReactNode;
  disabled?: boolean;
  onClick: () => void;
}

/**
 * Hay Day-style Contextual Radial Pot Wheel popping 52px glossy medallions around
 * tapped empty/growing plots, auto-clamped inside the living sky canvas.
 */
export function SkyGardenRadialWheel({
  anchor,
  garden,
  selectedSeedId,
  busy,
  onSelectSeed,
  onAction,
  onOpenShopSubTab,
  onClose,
}: SkyGardenRadialWheelProps) {
  const [subMenu, setSubMenu] = useState<'main' | 'boosters' | 'gems' | 'details'>('main');
  const plot = garden.plots[anchor.plotIndex];
  const potSpec = plot?.potId ? POT_BY_ID[plot.potId] : undefined;
  const plantSpec = plot?.plantId ? PLANT_BY_ID[plot.plantId] : undefined;

  const unlockedSeeds = useMemo(() => {
    const list = PLANT_CATALOG.filter((p) =>
      p.isHybrid ? Boolean(garden.discoveredPlants[p.id]) : p.tier < garden.unlockedTiers,
    );
    // Prioritize owned seeds + selected seed + highest tier yield
    return [...list]
      .sort((a, b) => {
        if (a.id === selectedSeedId) return -1;
        if (b.id === selectedSeedId) return 1;
        const ownA = garden.seeds[a.id] ?? 0;
        const ownB = garden.seeds[b.id] ?? 0;
        if (ownA > 0 && ownB === 0) return -1;
        if (ownB > 0 && ownA === 0) return 1;
        return b.baseSell - a.baseSell;
      })
      .slice(0, 4);
  }, [garden.discoveredPlants, garden.seeds, garden.unlockedTiers, selectedSeedId]);

  const quickPots = useMemo(() => {
    return [...POT_CATALOG]
      .sort((a, b) => {
        const spA = garden.sparePots[a.id] ?? 0;
        const spB = garden.sparePots[b.id] ?? 0;
        if (spA > 0 && spB === 0) return -1;
        if (spB > 0 && spA === 0) return 1;
        return a.cost - b.cost;
      })
      .slice(0, 4);
  }, [garden.sparePots]);

  if (!plot) return null;

  const radius = anchor.canvasW < 450 ? 62 : 72;
  const padX = radius + 44;
  const padTop = radius + 68;
  const padBot = radius + 82;
  const cx = Math.max(padX, Math.min(Math.max(padX, anchor.canvasW - padX), anchor.x));
  const cy = Math.max(padTop, Math.min(Math.max(padTop, anchor.canvasH - padBot), anchor.y));

  const options: RadialOption[] = [];

  if (subMenu === 'boosters') {
    for (const bid of ['quick_dew', 'golden_fertilizer', 'mutation_serum'] as const) {
      const b = BOOSTER_BY_ID[bid];
      const stock = garden.boostersBag?.[bid] ?? 0;
      options.push({
        id: bid,
        label: b.nameVi.split(' ').slice(0, 2).join(' '),
        sub: stock > 0 ? `x${stock}` : `${b.costGold}V`,
        sprite: b.sprite,
        disabled: busy,
        onClick: () => {
          onAction({ type: 'use_booster', boosterId: bid, plotIndex: plot.plotIndex });
          onClose();
        },
      });
    }
    options.push({
      id: 'back',
      label: 'Quay lại',
      icon: <X className="h-4 w-4" aria-hidden="true" />,
      onClick: () => setSubMenu('main'),
    });
  } else if (subMenu === 'gems') {
    for (const gem of GEM_CATALOG) {
      const bag = garden.gemsBag[gem.id] ?? 0;
      options.push({
        id: gem.id,
        label: gem.nameVi.replace('Ngọc ', ''),
        sub: bag > 0 ? `x${bag}` : `${gem.costGold}V`,
        sprite: gem.sprite,
        disabled: busy || plot.gemId === gem.id,
        onClick: () => {
          onAction({ type: 'inlay_gem', plotIndex: plot.plotIndex, gemId: gem.id });
          onClose();
        },
      });
    }
  } else if (!plot.potId) {
    // Empty Pedestal -> Quick-Place Pots + Pot Warehouse
    for (const pot of quickPots) {
      const sp = garden.sparePots[pot.id] ?? 0;
      options.push({
        id: pot.id,
        label: pot.nameVi.replace('Chậu ', '').slice(0, 11),
        sub: sp > 0 ? `x${sp}` : `${pot.cost}V`,
        sprite: pot.sprite,
        disabled: busy || (sp <= 0 && garden.gold < pot.cost),
        onClick: () => {
          onAction({ type: 'place_pot', plotIndex: plot.plotIndex, potId: pot.id });
          onClose();
        },
      });
    }
    options.push({
      id: 'more-pots',
      label: 'Kho Chậu',
      sprite: POT_BY_ID.celestial_crown.sprite,
      onClick: () => {
        onOpenShopSubTab('pots');
        onClose();
      },
    });
  } else if (!plot.plantId) {
    // Empty Pot -> Quick-Seed Fan + Enhance + Swap Pot
    for (const seed of unlockedSeeds) {
      const own = garden.seeds[seed.id] ?? 0;
      options.push({
        id: seed.id,
        label: seed.nameVi.split(' ').slice(0, 2).join(' '),
        sub: own > 0 ? `x${own}` : `${seed.seedCost}V`,
        sprite: seed.sprite,
        disabled: busy || (own <= 0 && garden.gold < seed.seedCost),
        onClick: () => {
          onSelectSeed(seed.id);
          onAction({ type: 'plant', plotIndex: plot.plotIndex, plantId: seed.id });
          onClose();
        },
      });
    }
    if (plot.potLevel < MAX_POT_LEVEL && potSpec) {
      const { goldCost, dustCost } = enhancePotCost(potSpec.tier, plot.potLevel);
      const pct = Math.round(enhanceSuccessBps(plot.potLevel, plot.potPityBps) / 100);
      options.push({
        id: 'enhance',
        label: `Cường +${plot.potLevel + 1}`,
        sub: `${pct}%`,
        sprite: TOOL_SPRITES.tool_enhance,
        disabled: busy || garden.gold < goldCost || garden.starDust < dustCost,
        onClick: () => {
          onAction({ type: 'enhance_pot', plotIndex: plot.plotIndex });
          onClose();
        },
      });
    }
    options.push({
      id: 'more-seeds',
      label: 'Kho Hạt',
      sprite: GUIDE_STEP_SPRITES.guide_plant,
      onClick: () => {
        onOpenShopSubTab('seeds');
        onClose();
      },
    });
  } else {
    // Growing Plant -> Water / Boosters / Enhance / Gem / Details
    if (!plot.watered && plot.progress < PROGRESS_MAX) {
      options.push({
        id: 'water',
        label: 'Tưới +20%',
        sprite: TOOL_SPRITES.tool_water,
        disabled: busy,
        onClick: () => {
          onAction({ type: 'water', plotIndex: plot.plotIndex });
          onClose();
        },
      });
    }
    if (plot.progress < PROGRESS_MAX) {
      options.push({
        id: 'boosters',
        label: 'Bón / Thuốc',
        sprite: BOOSTER_BY_ID.quick_dew.sprite,
        onClick: () => setSubMenu('boosters'),
      });
    }
    if (plot.potLevel < MAX_POT_LEVEL && potSpec) {
      const { goldCost, dustCost } = enhancePotCost(potSpec.tier, plot.potLevel);
      const luckyBonus = (garden.activeBuffs?.luckyEnhanceCharges ?? 0) > 0 ? 25 : 0;
      const pct = Math.min(
        100,
        Math.round(enhanceSuccessBps(plot.potLevel, plot.potPityBps) / 100) + luckyBonus,
      );
      options.push({
        id: 'enhance',
        label: `Nâng +${plot.potLevel + 1}`,
        sub: `${pct}%`,
        sprite: TOOL_SPRITES.tool_enhance,
        disabled: busy || garden.gold < goldCost || garden.starDust < dustCost,
        onClick: () => {
          onAction({ type: 'enhance_pot', plotIndex: plot.plotIndex });
          onClose();
        },
      });
    }
    options.push({
      id: 'gems',
      label: 'Khảm Ngọc',
      sprite: GEM_BY_ID.gem_crystal.sprite,
      onClick: () => setSubMenu('gems'),
    });
    options.push({
      id: 'details',
      label: 'Chi Tiết',
      icon: <Info className="h-5 w-5 text-sky-300" aria-hidden="true" />,
      onClick: () => setSubMenu('details'),
    });
  }

  const tierIdx = Math.floor(plot.plotIndex / PLOTS_PER_TIER);
  const fBuff = computeFloorBuffs(garden, tierIdx);
  const mods = plotModifiers(plot);
  const remSec = plantSpec
    ? Math.max(
        0,
        Math.ceil(((PROGRESS_MAX - plot.progress) / PROGRESS_MAX) * plantSpec.growthSec),
      )
    : 0;

  return (
    <>
      <div
        className="sg-radial-backdrop"
        onPointerDown={onClose}
        aria-hidden="true"
      />
      <div className="sg-radial-anchor" style={{ left: cx, top: cy }}>
        {subMenu === 'details' ? (
          <div
            className="sg-radial-detail-card"
            style={{ transform: 'translate(-50%, -55%)' }}
            role="dialog"
            aria-label={`Chi tiết ô #${plot.plotIndex + 1}`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <SkyGardenPlotBadge plot={plot} size={46} />
                <div className="min-w-0">
                  <p className="truncate text-xs font-black">
                    Ô #{plot.plotIndex + 1} · {potSpec?.nameVi ?? 'Trống'}
                  </p>
                  <p className="sg-muted text-[10px] font-bold">
                    {plantSpec
                      ? `${plantSpec.nameVi} (${Math.floor(plot.progress / 100)}%)`
                      : 'Sẵn sàng gieo hạt'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1 opacity-75 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            <div className="mt-2 space-y-1 text-[10px] font-bold">
              {plantSpec ? (
                <p>
                  Còn khoảng: <span className="font-mono font-black">~{remSec}s</span> · Đột biến:{' '}
                  <span className="text-violet-600 dark:text-violet-300">
                    {((plantSpec.baseMutBps + mods.mutBps + fBuff.mutBps) / 100).toFixed(1)}%
                  </span>
                </p>
              ) : null}
              <p>
                Tốc chậu/tầng:{' '}
                <span className="text-emerald-600 dark:text-emerald-300">
                  +{Math.round((mods.speedBps + fBuff.speedBps) / 100)}%
                </span>{' '}
                · Bảo hiểm cường hóa: +{Math.round(plot.potPityBps / 100)}%
              </p>
              {plot.mutation !== 'none' ? (
                <p className="inline-flex items-center gap-1 text-pink-600 dark:text-pink-300">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  Đột biến: {mutationLabelVi(plot.mutation)}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => setSubMenu('main')}
              className="sg-btn-3d sg-btn-3d--parchment mt-2 w-full min-h-[30px] py-1 text-[10px]"
            >
              Quay lại vòng thao tác
            </button>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng vòng thao tác"
              className="sg-radial-hub"
            >
              #{plot.plotIndex + 1}
            </button>
            {options.map((opt, idx) => {
              const angle = -Math.PI / 2 + (Math.PI * 2 * idx) / options.length;
              const ox = Math.cos(angle) * radius;
              const oy = Math.sin(angle) * radius;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={opt.disabled}
                  onClick={opt.onClick}
                  style={{
                    left: ox,
                    top: oy,
                    animationDelay: `${idx * 38}ms`,
                  }}
                  className="sg-radial-btn"
                >
                  {opt.sprite ? (
                    <SkyGardenSprite cell={opt.sprite} size={32} alt={opt.label} />
                  ) : (
                    opt.icon
                  )}
                  {opt.sub ? (
                    <span className="absolute -right-1 -top-1 rounded-full border border-slate-900 bg-yellow-300 px-1 font-mono text-[8.5px] font-black leading-tight text-slate-950">
                      {opt.sub}
                    </span>
                  ) : null}
                  <span className="sg-radial-label">{opt.label}</span>
                </button>
              );
            })}
          </>
        )}
      </div>
    </>
  );
}
