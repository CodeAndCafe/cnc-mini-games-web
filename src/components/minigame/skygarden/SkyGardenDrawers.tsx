'use client';

import {
  BookOpen,
  Bug,
  Coins,
  Droplets,
  Factory,
  FlaskConical,
  Gem,
  Plane,
  ShoppingBag,
  Sparkles,
  Sprout,
  TrendingUp,
  Users,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';

import {
  enhancePotCost,
  enhanceSuccessBps,
  GEM_CATALOG,
  HYBRID_PLANTS,
  MACHINE_CATALOG,
  mutationLabelVi,
  PLANT_BY_ID,
  PLANT_CATALOG,
  POT_BY_ID,
  POT_CATALOG,
  PRODUCT_BY_ID,
  PRODUCT_CATALOG,
} from '@/lib/minigame/skygarden/catalog';
import { marketPriceMultBps } from '@/lib/minigame/skygarden/engine';
import {
  type GardenActionPayload,
  type NeighborSummary,
  type SkyGardenState,
  MAX_POT_LEVEL,
  PROGRESS_MAX,
} from '@/lib/minigame/skygarden/types';

import {
  SkyGardenAlmanacTab,
  SkyGardenSocialTab,
} from '@/components/minigame/skygarden/SkyGardenSocialAlmanacTab';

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
  icon: typeof ShoppingBag;
}> = [
  { id: 'shop', label: 'Chăm & Kho', icon: ShoppingBag },
  { id: 'hybrid', label: 'Lai Tạo', icon: FlaskConical },
  { id: 'machines', label: 'Xưởng Máy', icon: Factory },
  { id: 'airship', label: 'Tàu & Chợ', icon: Plane },
  { id: 'social', label: 'Hàng Xóm & Thú', icon: Users },
  { id: 'almanac', label: 'Sổ Tay & NV', icon: BookOpen },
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

  const enhanceInfo = useMemo(() => {
    if (!plotPot || !plot) return null;
    const { goldCost, dustCost } = enhancePotCost(plotPot.tier, plot.potLevel);
    const chancePct = Math.round(enhanceSuccessBps(plot.potLevel, plot.potPityBps) / 100);
    return { goldCost, dustCost, chancePct };
  }, [plot, plotPot]);

  const unlockedPlants = useMemo(
    () =>
      PLANT_CATALOG.filter((p) =>
        p.isHybrid ? Boolean(garden.discoveredPlants[p.id]) : p.tier < garden.unlockedTiers,
      ),
    [garden.discoveredPlants, garden.unlockedTiers],
  );

  const discoveredHybridCount = useMemo(
    () => HYBRID_PLANTS.filter((h) => garden.discoveredPlants[h.id]).length,
    [garden.discoveredPlants],
  );

  const sellableEntries = useMemo(() => {
    const rows: Array<{
      key: string;
      itemId: string;
      kind: 'crop' | 'rare_crop' | 'product';
      nameVi: string;
      qty: number;
      unitPrice: number;
      multPct: number;
      mutation?: string;
    }> = [];
    for (const [id, qty] of Object.entries(garden.crops)) {
      if (qty <= 0 || !PLANT_BY_ID[id]) continue;
      const multBps = marketPriceMultBps(garden.gardenSeed, garden.marketEpoch, id);
      rows.push({
        key: `crop:${id}`,
        itemId: id,
        kind: 'crop',
        nameVi: PLANT_BY_ID[id].nameVi,
        qty,
        unitPrice: Math.max(1, Math.floor((PLANT_BY_ID[id].baseSell * multBps) / 10000)),
        multPct: Math.round(multBps / 100),
      });
    }
    for (const [rk, qty] of Object.entries(garden.rareCrops)) {
      if (qty <= 0) continue;
      const [plantId, mut] = rk.split(':');
      const spec = PLANT_BY_ID[plantId];
      if (!spec) continue;
      const multBps = marketPriceMultBps(garden.gardenSeed, garden.marketEpoch, plantId);
      const mutMult = mut === 'nebula' ? 45000 : mut === 'crystal' ? 30000 : 22000;
      const unitPrice = Math.max(
        1,
        Math.floor((Math.floor((spec.baseSell * mutMult) / 10000) * multBps) / 10000),
      );
      rows.push({
        key: `rare:${rk}`,
        itemId: rk,
        kind: 'rare_crop',
        nameVi: `${spec.nameVi} (${mutationLabelVi(mut as 'golden' | 'crystal' | 'nebula')})`,
        qty,
        unitPrice,
        multPct: Math.round(multBps / 100),
        mutation: mut,
      });
    }
    for (const [id, qty] of Object.entries(garden.products)) {
      if (qty <= 0 || !PRODUCT_BY_ID[id]) continue;
      const multBps = marketPriceMultBps(garden.gardenSeed, garden.marketEpoch, id);
      rows.push({
        key: `prod:${id}`,
        itemId: id,
        kind: 'product',
        nameVi: PRODUCT_BY_ID[id].nameVi,
        qty,
        unitPrice: Math.max(1, Math.floor((PRODUCT_BY_ID[id].baseSell * multBps) / 10000)),
        multPct: Math.round(multBps / 100),
      });
    }
    return rows.sort((a, b) => b.multPct - a.multPct);
  }, [garden.crops, garden.gardenSeed, garden.marketEpoch, garden.products, garden.rareCrops]);

  return (
    <aside className="sg-dock-card">
      <div className="sg-dock-tabs" role="tablist" aria-label="Chức năng Vườn Mây">
        {TABS.map((tab) => {
          const Icon = tab.icon;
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
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div className="sg-dock-body space-y-3 text-xs">
        {activeTab === 'shop' ? (
          <>
            {/* Selected Plot Action Inspector */}
            <div className="sg-plot-ribbon">
              <div>
                <p className="font-black text-[var(--ink-primary)]">
                  Ô #{plot.plotIndex + 1} · {plotPot ? `${plotPot.nameVi} +${plot.potLevel}` : 'Chưa đặt chậu'}
                </p>
                <p className="text-[11px] text-[var(--ink-secondary)]">
                  {plotPlant
                    ? `${plotPlant.nameVi} (${Math.floor(plot.progress / 100)}%)${
                        plot.pest !== 'none' ? ` · Có ${plot.pest === 'crow' ? 'Quạ' : 'Sâu'}!` : ''
                      }${plot.mutation !== 'none' ? ` · ${mutationLabelVi(plot.mutation)}` : ''}`
                    : plotPot
                      ? 'Sẵn sàng gieo hạt giống'
                      : 'Hãy chọn chậu bên dưới để đặt'}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {plot.plantId && plot.progress >= PROGRESS_MAX ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onAction({ type: 'harvest', plotIndex: plot.plotIndex })}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-emerald-600 px-3 font-black text-white hover:bg-emerald-500 disabled:opacity-50"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    Thu hoạch
                  </button>
                ) : null}
                {plot.plantId && plot.progress < PROGRESS_MAX && !plot.watered ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onAction({ type: 'water', plotIndex: plot.plotIndex })}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-sky-600 px-3 font-black text-white hover:bg-sky-500 disabled:opacity-50"
                  >
                    <Droplets className="h-3.5 w-3.5" aria-hidden="true" />
                    Tưới nước
                  </button>
                ) : null}
                {plot.pest !== 'none' ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onAction({ type: 'clear_pest', plotIndex: plot.plotIndex })}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-rose-600 px-3 font-black text-white hover:bg-rose-500 disabled:opacity-50"
                  >
                    <Bug className="h-3.5 w-3.5" aria-hidden="true" />
                    Dọn sâu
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
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-emerald-600 px-3 font-black text-white hover:bg-emerald-500 disabled:opacity-50"
                  >
                    <Sprout className="h-3.5 w-3.5" aria-hidden="true" />
                    Gieo {PLANT_BY_ID[selectedSeedId]?.nameVi ?? 'Hạt'}
                  </button>
                ) : null}
                {plot.potId && plot.potLevel < MAX_POT_LEVEL && enhanceInfo ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onAction({ type: 'enhance_pot', plotIndex: plot.plotIndex })}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-emerald-500/50 bg-emerald-500/15 px-2.5 font-extrabold text-emerald-700 dark:text-emerald-300 disabled:opacity-50"
                  >
                    +{plot.potLevel + 1} ({enhanceInfo.goldCost}V · {enhanceInfo.dustCost}B · {enhanceInfo.chancePct}%)
                  </button>
                ) : null}
              </div>
            </div>

            {/* Sub-tabs: Seeds / Pots / Gems */}
            <div className="flex gap-1.5">
              {(
                [
                  { id: 'seeds', label: `Hạt Giống (${unlockedPlants.length})` },
                  { id: 'pots', label: '12 Chậu Phép' },
                  { id: 'gems', label: '4 Ngọc Khảm' },
                ] as const
              ).map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setShopSubTab(sub.id)}
                  className={`min-h-[34px] rounded-xl px-3 text-[11px] font-black transition ${
                    shopSubTab === sub.id
                      ? 'bg-sky-600 text-white'
                      : 'border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)]'
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>

            {shopSubTab === 'seeds' ? (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {unlockedPlants.map((p) => {
                  const owned = garden.seeds[p.id] ?? 0;
                  const active = selectedSeedId === p.id;
                  return (
                    <div
                      key={p.id}
                      className={`flex flex-col justify-between rounded-xl border p-2.5 ${
                        active
                          ? 'border-emerald-500 bg-emerald-500/10'
                          : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <div>
                          <p className="font-black text-[var(--ink-primary)]">
                            {p.nameVi} {p.isHybrid ? '★' : ''}
                          </p>
                          <p className="text-[11px] text-[var(--ink-secondary)]">
                            {p.growthSec}s · Bán ~{p.baseSell}V · Kho: {owned}
                          </p>
                        </div>
                        <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-black text-emerald-700 dark:text-emerald-300">
                          {p.seedCost}V
                        </span>
                      </div>
                      <div className="mt-2 flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedSeedId(p.id)}
                          className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] py-1.5 font-bold text-[var(--ink-primary)]"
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
                          className="rounded-lg bg-emerald-600 px-2.5 py-1.5 font-black text-white hover:bg-emerald-500 disabled:opacity-50"
                        >
                          +3 ({p.seedCost * 3}V)
                        </button>
                      </div>
                    </div>
                  );
                })}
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
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <p className="font-black text-[var(--ink-primary)]">{pot.nameVi}</p>
                          <span className="font-mono text-[10px] font-black text-sky-600 dark:text-sky-300">
                            T{pot.tier} · {pot.cost}V
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--ink-secondary)]">
                          Tốc +{Math.round(pot.speedBps / 100)}% · ĐB +{(pot.mutBps / 100).toFixed(1)}% · Dư: {spare}
                        </p>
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
                        {spare > 0 ? `Đặt lên ô #${plot.plotIndex + 1}` : `Mua & Đặt (${pot.cost}V)`}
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
                      className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2.5"
                    >
                      <div>
                        <p className="inline-flex items-center gap-1.5 font-black text-[var(--ink-primary)]">
                          <Gem className="h-3.5 w-3.5" style={{ color: gem.colorHex }} aria-hidden="true" />
                          {gem.nameVi}
                        </p>
                        <p className="text-[11px] text-[var(--ink-secondary)]">
                          {gem.effectLabelVi} · {gem.costGold}V / {gem.costGems} Ngọc (Túi: {bag})
                        </p>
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
                        {equipped ? 'Đang khảm trên ô này' : `Khảm vào ô #${plot.plotIndex + 1}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : null}

        {activeTab === 'hybrid' ? (
          <div className="space-y-3">
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3">
              <p className="font-black text-[var(--ink-primary)]">
                Bàn Lai Tạo Giống Bí Mật ({discoveredHybridCount}/8)
              </p>
              {garden.hybridBench.readyHybridId ? (
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="font-bold text-emerald-700 dark:text-emerald-300">
                    Hoàn tất: 2x hạt {PLANT_BY_ID[garden.hybridBench.readyHybridId]?.nameVi}!
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onAction({ type: 'collect_hybrid' })}
                    className="rounded-xl bg-emerald-600 px-3 py-1.5 font-black text-white"
                  >
                    Nhận Hạt Lai
                  </button>
                </div>
              ) : garden.hybridBench.activeHybridId ? (
                <p className="mt-1 text-sky-700 dark:text-sky-300">
                  Đang lai tạo {PLANT_BY_ID[garden.hybridBench.activeHybridId]?.nameVi} · Còn{' '}
                  {garden.hybridBench.remainingSec}s
                </p>
              ) : (
                <p className="mt-1 text-[11px] text-[var(--ink-secondary)]">
                  Ghép 1 nông sản Cha + 1 nông sản Mẹ (45s) để nhận 2 hạt giống bí mật và mở khóa mua vĩnh viễn!
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2">
              {HYBRID_PLANTS.map((h) => {
                const a = h.parentA ?? '';
                const b = h.parentB ?? '';
                const haveA = garden.crops[a] ?? 0;
                const haveB = garden.crops[b] ?? 0;
                const canBreed =
                  haveA >= 1 &&
                  haveB >= 1 &&
                  !garden.hybridBench.activeHybridId &&
                  !garden.hybridBench.readyHybridId;
                return (
                  <div
                    key={h.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2.5"
                  >
                    <div>
                      <p className="font-black text-[var(--ink-primary)]">
                        {h.nameVi}{' '}
                        {garden.discoveredPlants[h.id] ? (
                          <span className="text-emerald-600 dark:text-emerald-400">✓ Đã mở</span>
                        ) : null}
                      </p>
                      <p className="text-[11px] text-[var(--ink-secondary)]">
                        {PLANT_BY_ID[a]?.nameVi} ({haveA}/1) + {PLANT_BY_ID[b]?.nameVi} ({haveB}/1) · Bán {h.baseSell}V
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy || !canBreed}
                      onClick={() =>
                        onAction({ type: 'start_hybrid', parentA: a, parentB: b })
                      }
                      className="rounded-xl bg-emerald-600 px-3 py-1.5 font-black text-white disabled:opacity-40"
                    >
                      Lai Tạo
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {activeTab === 'machines' ? (
          <div className="space-y-3">
            {MACHINE_CATALOG.map((m) => {
              const ms = garden.machines[m.id];
              const owned = Boolean(ms?.owned);
              const recipes = PRODUCT_CATALOG.filter((pr) => pr.machineId === m.id);
              return (
                <div
                  key={m.id}
                  className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-black text-[var(--ink-primary)]">{m.nameVi}</p>
                      <p className="text-[11px] text-[var(--ink-secondary)]">
                        {owned
                          ? ms?.readyOutputId
                            ? `Sẵn sàng nhận: ${PRODUCT_BY_ID[ms.readyOutputId]?.nameVi}`
                            : ms?.activeRecipeId
                              ? `Đang chế biến ${PRODUCT_BY_ID[ms.activeRecipeId]?.nameVi} (${ms.remainingSec}s)`
                              : 'Đang rảnh, sẵn sàng sản xuất'
                          : `Mở khóa với ${m.cost.toLocaleString('vi-VN')} Vàng`}
                      </p>
                    </div>
                    {!owned ? (
                      <button
                        type="button"
                        disabled={busy || garden.gold < m.cost}
                        onClick={() => onAction({ type: 'buy_machine', machineId: m.id })}
                        className="rounded-xl bg-sky-600 px-3 py-1.5 font-black text-white disabled:opacity-40"
                      >
                        Mua ({m.cost}V)
                      </button>
                    ) : ms?.readyOutputId ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onAction({ type: 'collect_craft', machineId: m.id })}
                        className="rounded-xl bg-emerald-600 px-3 py-1.5 font-black text-white"
                      >
                        Nhận hàng
                      </button>
                    ) : null}
                  </div>
                  {owned ? (
                    <div className="grid grid-cols-1 gap-1.5">
                      {recipes.map((pr) => {
                        const canCraft =
                          !ms?.activeRecipeId &&
                          !ms?.readyOutputId &&
                          Object.entries(pr.ingredients).every(
                            ([cid, need]) => (garden.crops[cid] ?? 0) >= need,
                          );
                        const ingText = Object.entries(pr.ingredients)
                          .map(([cid, need]) => `${PLANT_BY_ID[cid]?.nameVi ?? cid} ${garden.crops[cid] ?? 0}/${need}`)
                          .join(' + ');
                        return (
                          <div
                            key={pr.id}
                            className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5"
                          >
                            <div>
                              <p className="font-bold text-[var(--ink-primary)]">
                                {pr.nameVi} ({pr.craftSec}s · {pr.baseSell}V)
                              </p>
                              <p className="text-[10px] text-[var(--ink-secondary)]">{ingText}</p>
                            </div>
                            <button
                              type="button"
                              disabled={busy || !canCraft}
                              onClick={() => onAction({ type: 'start_craft', recipeId: pr.id })}
                              className="rounded-lg bg-emerald-600 px-2.5 py-1 font-black text-white disabled:opacity-40"
                            >
                              Chế tạo
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : null}

        {activeTab === 'airship' ? (
          <div className="space-y-3">
            {/* 3 Airship Crates */}
            <div className="space-y-2 rounded-xl border border-sky-500/35 bg-sky-500/10 p-3">
              <div className="flex items-center justify-between">
                <p className="font-black text-[var(--ink-primary)]">
                  Khinh Khí Cầu Chuyến #{garden.airship.orderSeq}
                </p>
                <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                  Rương lớn: +{garden.airship.grandRewardGold}V · +{garden.airship.grandRewardStarDust}B · +{garden.airship.grandRewardGems} Ngọc
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2">
                {garden.airship.crates.map((crate) => {
                  const itemName =
                    crate.itemKind === 'product'
                      ? PRODUCT_BY_ID[crate.itemId]?.nameVi ?? crate.itemId
                      : PLANT_BY_ID[crate.itemId]?.nameVi ?? crate.itemId;
                  const have =
                    crate.itemKind === 'product'
                      ? garden.products[crate.itemId] ?? 0
                      : garden.crops[crate.itemId] ?? 0;
                  return (
                    <div
                      key={crate.crateIndex}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-2"
                    >
                      <div>
                        <p className="font-bold text-[var(--ink-primary)]">
                          Kiện #{crate.crateIndex + 1}: {itemName} ({have}/{crate.quantity})
                        </p>
                        <p className="text-[10px] text-[var(--ink-secondary)]">
                          Thưởng: +{crate.rewardGold}V · +{crate.rewardStarDust} Bụi Sao · +{crate.rewardXp} XP
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busy || crate.fulfilled || have < crate.quantity}
                        onClick={() =>
                          onAction({ type: 'fulfill_airship', crateIndex: crate.crateIndex })
                        }
                        className="rounded-xl bg-sky-600 px-3 py-1.5 font-black text-white disabled:opacity-40"
                      >
                        {crate.fulfilled ? 'Đã chất ✓' : 'Giao kiện'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Dynamic Sky Market */}
            <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3">
              <p className="inline-flex items-center gap-1.5 font-black text-[var(--ink-primary)]">
                <TrendingUp className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                Chợ Trời Động (Chu kỳ 5 phút · 70% - 155%)
              </p>
              {sellableEntries.length === 0 ? (
                <p className="text-[11px] text-[var(--ink-secondary)]">
                  Kho nông sản và đặc sản đang trống. Hãy thu hoạch cây chín để giao dịch!
                </p>
              ) : (
                <div className="space-y-1.5">
                  {sellableEntries.map((row) => (
                    <div
                      key={row.key}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1.5"
                    >
                      <div>
                        <p className="font-bold text-[var(--ink-primary)]">
                          {row.nameVi} x{row.qty}
                        </p>
                        <p className="text-[10px] text-[var(--ink-secondary)]">
                          Giá: <strong className="text-emerald-600 dark:text-emerald-400">{row.unitPrice}V</strong>{' '}
                          ({row.multPct}%)
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          onAction({
                            type: 'sell_market',
                            itemId: row.itemId,
                            itemKind: row.kind,
                            quantity: row.qty,
                            ...(row.mutation ? { mutation: row.mutation } : {}),
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 font-black text-white"
                      >
                        <Coins className="h-3 w-3" aria-hidden="true" />
                        Bán hết (+{row.unitPrice * row.qty}V)
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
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
