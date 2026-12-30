'use client';

import { Lock } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import {
  enhancePotCost,
  enhanceSuccessBps,
  GEM_BY_ID,
  GEM_CATALOG,
  GUIDE_STEP_SPRITES,
  HYBRID_PLANTS,
  MACHINE_BY_ID,
  mutationLabelVi,
  PET_BY_ID,
  PLANT_BY_ID,
  PLANT_CATALOG,
  POT_BY_ID,
  POT_CATALOG,
  PROP_SPRITES,
  TOOL_SPRITES,
  UI_ICON_SPRITES,
} from '@/lib/minigame/skygarden/catalog';
import {
  type GardenActionPayload,
  type NeighborSummary,
  type SkyGardenState,
  type SpriteCell,
  MAX_POT_LEVEL,
  PROGRESS_MAX,
} from '@/lib/minigame/skygarden/types';

import { SkyGardenAirshipMarketTab } from '@/components/minigame/skygarden/SkyGardenAirshipMarketTab';
import {
  SkyGardenAlmanacTab,
  SkyGardenSocialTab,
} from '@/components/minigame/skygarden/SkyGardenSocialAlmanacTab';
import {
  SkyGardenPlotBadge,
  SkyGardenSprite,
} from '@/components/minigame/skygarden/SkyGardenSprite';
import {
  SkyGardenHybridTab,
  SkyGardenMachinesTab,
} from '@/components/minigame/skygarden/SkyGardenWorkshopHybridTabs';

export type SkyGardenDrawerTab =
  | 'shop'
  | 'hybrid'
  | 'machines'
  | 'airship'
  | 'social'
  | 'almanac';

export interface SkyGardenDrawersProps {
  activeTab: SkyGardenDrawerTab;
  onTabChange: (tab: SkyGardenDrawerTab) => void;
  garden: SkyGardenState;
  selectedPlotIndex: number;
  neighbors: NeighborSummary[];
  visitingNeighbor: SkyGardenState | null;
  busy: boolean;
  canSubmitZenScore: boolean;
  submittingZenScore: boolean;
  onAction: (payload: GardenActionPayload) => void;
  onVisitNeighbor: (targetId: string) => void;
  onLeaveNeighbor: () => void;
  onInteractNeighbor: (
    targetId: string,
    action: 'water' | 'clear_pest' | 'steal',
    plotIndex: number,
  ) => void;
  onSubmitZenScore: () => void;
}

const TABS: ReadonlyArray<{
  id: SkyGardenDrawerTab;
  label: string;
  sprite: SpriteCell;
}> = [
  { id: 'shop', label: 'Chăm & Kho', sprite: GUIDE_STEP_SPRITES.guide_plant },
  { id: 'hybrid', label: 'Lai Tạo', sprite: PROP_SPRITES.hybrid_bench },
  { id: 'machines', label: 'Xưởng Máy', sprite: MACHINE_BY_ID.juice_press.sprite },
  { id: 'airship', label: 'Tàu & Chợ', sprite: PROP_SPRITES.airship },
  { id: 'social', label: 'Hàng Xóm & Thú', sprite: PET_BY_ID.cloud_puppy.sprite },
  { id: 'almanac', label: 'Sổ Tay & NV', sprite: UI_ICON_SPRITES.icon_almanac },
];

export function SkyGardenDrawers({
  activeTab,
  onTabChange,
  garden,
  selectedPlotIndex,
  neighbors,
  visitingNeighbor,
  busy,
  canSubmitZenScore,
  submittingZenScore,
  onAction,
  onVisitNeighbor,
  onLeaveNeighbor,
  onInteractNeighbor,
  onSubmitZenScore,
}: SkyGardenDrawersProps) {
  const [selectedSeedId, setSelectedSeedId] = useState('sunflower');
  const [shopSubTab, setShopSubTab] = useState<'seeds' | 'pots' | 'gems'>('seeds');

  const plot = garden.plots[selectedPlotIndex] ?? garden.plots[0];
  const plotPlant = plot?.plantId ? PLANT_BY_ID[plot.plantId] : undefined;
  const plotPot = plot?.potId ? POT_BY_ID[plot.potId] : undefined;
  const plotGem = plot?.gemId ? GEM_BY_ID[plot.gemId] : undefined;
  const selectedSeedSpec = PLANT_BY_ID[selectedSeedId];

  const enhanceInfo = useMemo(() => {
    if (!plotPot || !plot) return null;
    const { goldCost, dustCost } = enhancePotCost(plotPot.tier, plot.potLevel);
    const chancePct = Math.round(
      enhanceSuccessBps(plot.potLevel, plot.potPityBps) / 100,
    );
    return { goldCost, dustCost, chancePct };
  }, [plot, plotPot]);

  const unlockedPlants = useMemo(
    () =>
      PLANT_CATALOG.filter((p) =>
        p.isHybrid
          ? Boolean(garden.discoveredPlants[p.id])
          : p.tier < garden.unlockedTiers,
      ),
    [garden.discoveredPlants, garden.unlockedTiers],
  );

  const lockedTeaserPlants = useMemo(
    () =>
      PLANT_CATALOG.filter(
        (p) => !p.isHybrid && p.tier >= garden.unlockedTiers,
      ).slice(0, 4),
    [garden.unlockedTiers],
  );

  const discoveredHybridCount = useMemo(
    () => HYBRID_PLANTS.filter((h) => garden.discoveredPlants[h.id]).length,
    [garden.discoveredPlants],
  );

  return (
    <aside className="sg-dock-card">
      <div className="sg-dock-tabs" role="tablist" aria-label="Chức năng Vườn Mây">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              data-active={isActive}
              onClick={() => onTabChange(tab.id)}
              className="sg-dock-tab"
            >
              <SkyGardenSprite cell={tab.sprite} size={20} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div className="sg-dock-body space-y-3 text-xs">
        {activeTab === 'shop' ? (
          <>
            {/* Selected Plot Visual Inspector */}
            <div className="sg-plot-ribbon">
              <div className="flex min-w-0 items-center gap-3">
                <SkyGardenPlotBadge plot={plot} size={68} />
                <div className="min-w-0">
                  <p className="truncate font-black text-[var(--ink-primary)]">
                    Ô #{plot.plotIndex + 1} ·{' '}
                    {plotPot
                      ? `${plotPot.nameVi} +${plot.potLevel}`
                      : 'Chưa đặt chậu'}
                  </p>
                  <p className="text-[11px] text-[var(--ink-secondary)]">
                    {plotPlant
                      ? `${plotPlant.nameVi} (${Math.floor(plot.progress / 100)}%)${
                          plot.pest !== 'none'
                            ? ` · Có ${plot.pest === 'crow' ? 'Quạ' : 'Sâu'}!`
                            : ''
                        }${
                          plot.mutation !== 'none'
                            ? ` · ${mutationLabelVi(plot.mutation)}`
                            : ''
                        }`
                      : plotPot
                        ? 'Sẵn sàng gieo hạt giống'
                        : 'Chọn hình chậu bên dưới để đặt lên đảo'}
                  </p>
                  {plotGem ? (
                    <p className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-extrabold text-violet-700 dark:text-violet-300">
                      <SkyGardenSprite cell={plotGem.sprite} size={15} />
                      {plotGem.nameVi} ({plotGem.effectLabelVi})
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {plot.plantId && plot.progress >= PROGRESS_MAX ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      onAction({ type: 'harvest', plotIndex: plot.plotIndex })
                    }
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3 font-black text-white shadow-sm hover:bg-emerald-500 disabled:opacity-50"
                  >
                    <SkyGardenSprite cell={TOOL_SPRITES.tool_harvest} size={22} />
                    <span>Thu hoạch</span>
                  </button>
                ) : null}
                {plot.plantId && plot.progress < PROGRESS_MAX && !plot.watered ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      onAction({ type: 'water', plotIndex: plot.plotIndex })
                    }
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-sky-600 px-3 font-black text-white shadow-sm hover:bg-sky-500 disabled:opacity-50"
                  >
                    <SkyGardenSprite cell={TOOL_SPRITES.tool_water} size={22} />
                    <span>Tưới nước</span>
                  </button>
                ) : null}
                {plot.pest !== 'none' ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      onAction({ type: 'clear_pest', plotIndex: plot.plotIndex })
                    }
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-rose-600 px-3 font-black text-white shadow-sm hover:bg-rose-500 disabled:opacity-50"
                  >
                    <SkyGardenSprite cell={TOOL_SPRITES.tool_pest_net} size={22} />
                    <span>Bắt sâu</span>
                  </button>
                ) : null}
                {plot.potId && !plot.plantId ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      onAction({
                        type: 'plant',
                        plotIndex: plot.plotIndex,
                        plantId: selectedSeedId,
                      })
                    }
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3 font-black text-white shadow-sm hover:bg-emerald-500 disabled:opacity-50"
                  >
                    <SkyGardenSprite
                      cell={selectedSeedSpec?.sprite ?? GUIDE_STEP_SPRITES.guide_plant}
                      size={22}
                    />
                    <span>Gieo {selectedSeedSpec?.nameVi ?? 'Hạt'}</span>
                  </button>
                ) : null}
                {plot.potId && plot.potLevel < MAX_POT_LEVEL && enhanceInfo ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      onAction({ type: 'enhance_pot', plotIndex: plot.plotIndex })
                    }
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-emerald-500/50 bg-emerald-500/15 px-2.5 font-extrabold text-emerald-700 hover:bg-emerald-500/25 dark:text-emerald-300 disabled:opacity-50"
                  >
                    <SkyGardenSprite cell={TOOL_SPRITES.tool_enhance} size={20} />
                    <span>
                      +{plot.potLevel + 1} ({enhanceInfo.goldCost}V ·{' '}
                      {enhanceInfo.dustCost}B · {enhanceInfo.chancePct}%)
                    </span>
                  </button>
                ) : null}
              </div>
            </div>

            {/* Illustrated Sub-tabs: Seeds / Pots / Gems */}
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  {
                    id: 'seeds',
                    label: `Hạt Giống (${unlockedPlants.length})`,
                    sprite: PLANT_BY_ID.sunflower.sprite,
                  },
                  {
                    id: 'pots',
                    label: '12 Chậu Phép',
                    sprite: POT_BY_ID.sky_ceramic.sprite,
                  },
                  {
                    id: 'gems',
                    label: '4 Ngọc Khảm',
                    sprite: GEM_BY_ID.gem_crystal.sprite,
                  },
                ] as const
              ).map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setShopSubTab(sub.id)}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-[11px] font-black transition ${
                    shopSubTab === sub.id
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)] hover:border-sky-500/50'
                  }`}
                >
                  <SkyGardenSprite cell={sub.sprite} size={18} />
                  <span>{sub.label}</span>
                </button>
              ))}
            </div>

            {shopSubTab === 'seeds' ? (
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {unlockedPlants.map((p) => {
                    const owned = garden.seeds[p.id] ?? 0;
                    const active = selectedSeedId === p.id;
                    return (
                      <div
                        key={p.id}
                        className={`flex flex-col justify-between rounded-xl border p-2.5 transition ${
                          active
                            ? 'border-emerald-500 bg-emerald-500/12 ring-1 ring-emerald-500/40'
                            : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="relative flex h-13 w-13 shrink-0 items-center justify-center rounded-xl border border-emerald-500/25 bg-[var(--surface-card)]">
                            <SkyGardenSprite
                              cell={p.sprite}
                              size={48}
                              alt={p.nameVi}
                            />
                            <span className="absolute -right-1 -top-1 rounded-full bg-slate-900 px-1.5 py-0.5 font-mono text-[9px] font-black text-white">
                              x{owned}
                            </span>
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-black text-[var(--ink-primary)]">
                              {p.nameVi} {p.isHybrid ? '★' : ''}
                            </p>
                            <p className="text-[10px] font-semibold text-[var(--ink-secondary)]">
                              {p.growthSec}s · Lãi ~{p.baseSell}V
                            </p>
                            <span className="mt-0.5 inline-flex items-center gap-0.5 rounded-md bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-black text-emerald-700 dark:text-emerald-300">
                              <SkyGardenSprite
                                cell={UI_ICON_SPRITES.icon_gold}
                                size={13}
                              />
                              {p.seedCost}V/hạt
                            </span>
                          </div>
                        </div>
                        <div className="mt-2 flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedSeedId(p.id)}
                            className={`flex-1 rounded-lg border py-1.5 font-bold ${
                              active
                                ? 'border-emerald-500 bg-emerald-600 text-white'
                                : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)]'
                            }`}
                          >
                            {active ? 'Đang chọn' : 'Chọn gieo'}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              onAction({
                                type: 'buy_item',
                                itemId: p.id,
                                itemKind: 'seed',
                                quantity: 3,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 font-black text-white hover:bg-emerald-500 disabled:opacity-50"
                          >
                            +3 ({p.seedCost * 3}V)
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Locked Higher-Tier Flower Teasers */}
                {lockedTeaserPlants.length > 0 ? (
                  <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-2">
                    <p className="text-[10px] font-black uppercase tracking-wider text-[var(--ink-muted)]">
                      Hoa hiếm sắp mở ở tầng mây cao hơn
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {lockedTeaserPlants.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center gap-2 rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2 opacity-85"
                        >
                          <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-card)]">
                            <SkyGardenSprite
                              cell={p.sprite}
                              size={38}
                              alt={p.nameVi}
                              dimmed
                            />
                            <Lock
                              className="absolute bottom-0.5 right-0.5 h-3 w-3 text-slate-600 dark:text-slate-300"
                              aria-hidden="true"
                            />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[11px] font-black text-[var(--ink-primary)]">
                              {p.nameVi}
                            </p>
                            <p className="text-[10px] font-bold text-sky-700 dark:text-sky-300">
                              Mở Tầng {p.tier + 1} · {p.baseSell}V
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : shopSubTab === 'pots' ? (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {POT_CATALOG.map((pot) => {
                  const spare = garden.sparePots[pot.id] ?? 0;
                  return (
                    <div
                      key={pot.id}
                      className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2.5"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-sky-500/25 bg-[var(--surface-card)]">
                          <SkyGardenSprite
                            cell={pot.sprite}
                            size={50}
                            alt={pot.nameVi}
                          />
                          {spare > 0 ? (
                            <span className="absolute -right-1 -top-1 rounded-full bg-sky-600 px-1.5 py-0.5 font-mono text-[9px] font-black text-white">
                              x{spare}
                            </span>
                          ) : null}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <p className="truncate font-black text-[var(--ink-primary)]">
                              {pot.nameVi}
                            </p>
                            <span className="shrink-0 rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] font-black text-sky-700 dark:text-sky-300">
                              T{pot.tier}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[10px] font-semibold text-[var(--ink-secondary)]">
                            Tốc +{Math.round(pot.speedBps / 100)}% · ĐB +
                            {(pot.mutBps / 100).toFixed(1)}%
                          </p>
                          <p className="inline-flex items-center gap-0.5 text-[10px] font-black text-emerald-700 dark:text-emerald-300">
                            <SkyGardenSprite cell={UI_ICON_SPRITES.icon_gold} size={13} />
                            {pot.cost.toLocaleString('vi-VN')}V
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busy || Boolean(plot.plantId)}
                        onClick={() =>
                          onAction({
                            type: 'place_pot',
                            plotIndex: plot.plotIndex,
                            potId: pot.id,
                          })
                        }
                        className="mt-2 rounded-lg bg-sky-600 py-1.5 font-black text-white hover:bg-sky-500 disabled:opacity-45"
                      >
                        {spare > 0
                          ? `Đặt lên ô #${plot.plotIndex + 1}`
                          : `Mua & Đặt (${pot.cost}V)`}
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {GEM_CATALOG.map((gem) => {
                  const bag = garden.gemsBag[gem.id] ?? 0;
                  const equipped = plot.gemId === gem.id;
                  return (
                    <div
                      key={gem.id}
                      className={`flex flex-col justify-between rounded-xl border p-2.5 ${
                        equipped
                          ? 'border-violet-500 bg-violet-500/12'
                          : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="relative flex h-13 w-13 shrink-0 items-center justify-center rounded-xl border border-violet-500/30 bg-[var(--surface-card)]">
                          <SkyGardenSprite
                            cell={gem.sprite}
                            size={46}
                            alt={gem.nameVi}
                          />
                          {bag > 0 ? (
                            <span className="absolute -right-1 -top-1 rounded-full bg-violet-600 px-1.5 py-0.5 font-mono text-[9px] font-black text-white">
                              x{bag}
                            </span>
                          ) : null}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-black text-[var(--ink-primary)]">
                            {gem.nameVi}
                          </p>
                          <span className="mt-0.5 inline-block rounded-md bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-black text-violet-700 dark:text-violet-300">
                            {gem.effectLabelVi}
                          </span>
                          <p className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold text-[var(--ink-secondary)]">
                            <SkyGardenSprite cell={UI_ICON_SPRITES.icon_gold} size={12} />
                            {gem.costGold}V /
                            <SkyGardenSprite
                              cell={UI_ICON_SPRITES.icon_sky_gem}
                              size={12}
                            />
                            {gem.costGems}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busy || !plot.potId || equipped}
                        onClick={() =>
                          onAction({
                            type: 'inlay_gem',
                            plotIndex: plot.plotIndex,
                            gemId: gem.id,
                          })
                        }
                        className="mt-2 rounded-lg bg-violet-600 py-1.5 font-black text-white hover:bg-violet-500 disabled:opacity-45"
                      >
                        {equipped
                          ? 'Đang khảm trên ô này'
                          : `Khảm vào ô #${plot.plotIndex + 1}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : null}

        {activeTab === 'hybrid' ? (
          <SkyGardenHybridTab
            garden={garden}
            discoveredHybridCount={discoveredHybridCount}
            busy={busy}
            onAction={onAction}
          />
        ) : null}

        {activeTab === 'machines' ? (
          <SkyGardenMachinesTab
            garden={garden}
            busy={busy}
            onAction={onAction}
          />
        ) : null}

        {activeTab === 'airship' ? (
          <SkyGardenAirshipMarketTab
            garden={garden}
            busy={busy}
            onAction={onAction}
          />
        ) : null}

        {activeTab === 'social' ? (
          <SkyGardenSocialTab
            garden={garden}
            neighbors={neighbors}
            visitingNeighbor={visitingNeighbor}
            busy={busy}
            onAction={onAction}
            onVisitNeighbor={onVisitNeighbor}
            onLeaveNeighbor={onLeaveNeighbor}
            onInteractNeighbor={onInteractNeighbor}
          />
        ) : null}

        {activeTab === 'almanac' ? (
          <SkyGardenAlmanacTab
            garden={garden}
            discoveredHybridCount={discoveredHybridCount}
            busy={busy}
            canSubmitZenScore={canSubmitZenScore}
            submittingZenScore={submittingZenScore}
            onAction={onAction}
            onSubmitZenScore={onSubmitZenScore}
          />
        ) : null}
      </div>
    </aside>
  );
}
