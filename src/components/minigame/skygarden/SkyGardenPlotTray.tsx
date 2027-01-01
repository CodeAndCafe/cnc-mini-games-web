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
  MAX_POT_LEVEL,
  PLOTS_PER_TIER,
  PROGRESS_MAX,
  type SkyGardenState,
  type SpriteCell,
} from '@/lib/minigame/skygarden/types';

import {
  SkyGardenPlotBadge,
  SkyGardenSprite,
} from '@/components/minigame/skygarden/SkyGardenSprite';

export interface SkyGardenPlotTrayProps {
  plotIndex: number;
  garden: SkyGardenState;
  selectedSeedId: string;
  busy: boolean;
  onSelectSeed: (plantId: string) => void;
  onAction: (payload: GardenActionPayload) => void;
  onOpenShopSubTab: (sub: 'seeds' | 'pots' | 'gems' | 'boosters') => void;
  onClose: () => void;
}

interface TrayOption {
  id: string;
  label: string;
  sub?: string;
  sprite?: SpriteCell;
  icon?: React.ReactNode;
  disabled?: boolean;
  onClick: () => void;
}

/** Everything that can be done with one plot, as a readable row of cards above the dock. */
export function SkyGardenPlotTray({
  plotIndex,
  garden,
  selectedSeedId,
  busy,
  onSelectSeed,
  onAction,
  onOpenShopSubTab,
  onClose,
}: SkyGardenPlotTrayProps) {
  const [subMenu, setSubMenu] = useState<'main' | 'boosters' | 'gems' | 'details'>('main');
  const plot = garden.plots[plotIndex];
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
      });
  }, [garden.discoveredPlants, garden.seeds, garden.unlockedTiers, selectedSeedId]);

  const quickPots = useMemo(() => {
    return [...POT_CATALOG]
      .sort((a, b) => {
        const spA = garden.sparePots[a.id] ?? 0;
        const spB = garden.sparePots[b.id] ?? 0;
        if (spA > 0 && spB === 0) return -1;
        if (spB > 0 && spA === 0) return 1;
        return a.cost - b.cost;
      });
  }, [garden.sparePots]);

  if (!plot) return null;

  const options: TrayOption[] = [];

  if (subMenu === 'boosters') {
    for (const bid of ['quick_dew', 'golden_fertilizer', 'mutation_serum'] as const) {
      const b = BOOSTER_BY_ID[bid];
      const stock = garden.boostersBag?.[bid] ?? 0;
      options.push({
        id: bid,
        label: b.nameVi,
        sub: stock > 0 ? `Có ${stock}` : `${b.costGold.toLocaleString('vi-VN')} vàng`,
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
        sub: bag > 0 ? `Có ${bag}` : `${gem.costGold.toLocaleString('vi-VN')} vàng`,
        sprite: gem.sprite,
        disabled: busy || plot.gemId === gem.id,
        onClick: () => {
          onAction({ type: 'inlay_gem', plotIndex: plot.plotIndex, gemId: gem.id });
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
  } else if (!plot.potId) {
    // Empty Pedestal -> Quick-Place Pots + Pot Warehouse
    for (const pot of quickPots) {
      const sp = garden.sparePots[pot.id] ?? 0;
      options.push({
        id: pot.id,
        label: pot.nameVi.replace('Chậu ', ''),
        sub: sp > 0 ? `Có ${sp}` : `${pot.cost.toLocaleString('vi-VN')} vàng`,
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
      label: 'Tất cả chậu',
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
        label: seed.nameVi,
        sub: own > 0 ? `Có ${own}` : `${seed.seedCost.toLocaleString('vi-VN')} vàng`,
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
        label: `Nâng chậu +${plot.potLevel + 1}`,
        sub: `${goldCost.toLocaleString('vi-VN')} vàng, ${pct}%`,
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
      label: 'Tất cả hạt',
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
        label: 'Bón phân',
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
        label: `Nâng chậu +${plot.potLevel + 1}`,
        sub: `${goldCost.toLocaleString('vi-VN')} vàng, ${pct}%`,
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
      label: 'Gắn ngọc',
      sprite: GEM_BY_ID.gem_crystal.sprite,
      onClick: () => setSubMenu('gems'),
    });
    options.push({
      id: 'details',
      label: 'Chi tiết',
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

  const title = !plot.potId
    ? 'Chọn chậu'
    : !plantSpec
      ? 'Chọn hạt để gieo'
      : `${plantSpec.nameVi}${plot.progress >= PROGRESS_MAX ? ' đã chín' : `, chín sau khoảng ${remSec >= 90 ? `${Math.ceil(remSec / 60)} phút` : `${remSec} giây`}`}`;

  return (
    <div className="sg-tray" role="dialog" aria-label={`${title}, ô ${(plotIndex % PLOTS_PER_TIER) + 1}`}>
      <div className="sg-tray-head">
        <SkyGardenPlotBadge plot={plot} size={30} />
        <p className="min-w-0 flex-1 truncate">{title}</p>
        <button type="button" onClick={onClose} aria-label="Đóng" className="sg-tray-close">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      {subMenu === 'details' ? (
        <div className="space-y-1 px-3 pb-3 text-xs font-bold">
          <p>
            {potSpec?.nameVi ?? 'Chưa có chậu'}
            {plot.potLevel > 0 ? ` +${plot.potLevel}` : ''}. Chậu và tầng giúp lớn nhanh hơn{' '}
            {Math.round((mods.speedBps + fBuff.speedBps) / 100)}%.
          </p>
          {plantSpec ? (
            <p>
              Cơ hội đột biến {((plantSpec.baseMutBps + mods.mutBps + fBuff.mutBps) / 100).toFixed(1)}%. Bán được{' '}
              {plantSpec.baseSell.toLocaleString('vi-VN')} vàng mỗi cây.
            </p>
          ) : null}
          {plot.potPityBps > 0 ? (
            <p>Lần nâng chậu tới được cộng thêm {Math.round(plot.potPityBps / 100)}% cơ hội.</p>
          ) : null}
          {plot.mutation !== 'none' ? (
            <p className="inline-flex items-center gap-1 text-pink-600 dark:text-pink-300">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Đột biến {mutationLabelVi(plot.mutation)}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => setSubMenu('main')}
            className="sg-btn-3d sg-btn-3d--parchment mt-1 w-full"
          >
            Quay lại
          </button>
        </div>
      ) : (
        <div className="sg-tray-row">
          {options.map((opt) => (
            <button
              key={opt.id}
              type="button"
              disabled={opt.disabled}
              onClick={opt.onClick}
              className="sg-tray-card"
            >
              <span className="flex h-9 items-center">
                {opt.sprite ? <SkyGardenSprite cell={opt.sprite} size={36} /> : opt.icon}
              </span>
              <span className="sg-tray-name">{opt.label}</span>
              {opt.sub ? <span className="sg-tray-sub">{opt.sub}</span> : null}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
