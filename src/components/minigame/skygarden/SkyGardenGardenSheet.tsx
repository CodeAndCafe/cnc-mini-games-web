'use client';

import { Lock, Sparkles } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import {
  BOOSTER_BY_ID,
  BOOSTER_CATALOG,
  DECOR_BY_ID,
  DECOR_CATALOG,
  enhancePotCost,
  enhanceSuccessBps,
  GEM_BY_ID,
  GEM_CATALOG,
  mutationLabelVi,
  PLANT_BY_ID,
  PLANT_CATALOG,
  POT_BY_ID,
  POT_CATALOG,
  TIER_CATALOG,
  TOOL_SPRITES,
} from '@/lib/minigame/skygarden/catalog';
import {
  type GardenActionPayload,
  type SkyGardenState,
  DECORS_PER_TIER,
  MAX_POT_LEVEL,
  PROGRESS_MAX,
} from '@/lib/minigame/skygarden/types';

import {
  RARITY_META_VI,
  SkyGardenPlotBadge,
  SkyGardenSprite,
} from '@/components/minigame/skygarden/SkyGardenSprite';

export type GardenShopSubTab = 'seeds' | 'pots' | 'gems' | 'decors' | 'boosters';

export interface SkyGardenGardenSheetProps {
  garden: SkyGardenState;
  activeTier: number;
  selectedPlotIndex: number;
  subTab: GardenShopSubTab;
  onSubTabChange: (sub: GardenShopSubTab) => void;
  selectedSeedId: string;
  onSelectSeed: (plantId: string) => void;
  selectedDecorSlot: number;
  onSelectDecorSlot: (slot: number) => void;
  busy: boolean;
  onAction: (payload: GardenActionPayload) => void;
}

export function SkyGardenGardenSheet({
  garden,
  activeTier,
  selectedPlotIndex,
  subTab,
  onSubTabChange,
  selectedSeedId,
  onSelectSeed,
  selectedDecorSlot,
  onSelectDecorSlot,
  busy,
  onAction,
}: SkyGardenGardenSheetProps) {
  const [potToConfirm, setPotToConfirm] = useState<string | null>(null);
  const plot = garden.plots[selectedPlotIndex] ?? garden.plots[0];
  const plotPlant = plot?.plantId ? PLANT_BY_ID[plot.plantId] : undefined;
  const plotPot = plot?.potId ? POT_BY_ID[plot.potId] : undefined;
  const plotGem = plot?.gemId ? GEM_BY_ID[plot.gemId] : undefined;
  const selectedSeedSpec = PLANT_BY_ID[selectedSeedId];

  const enhanceInfo = useMemo(() => {
    if (!plotPot || !plot) return null;
    const { goldCost, dustCost } = enhancePotCost(plotPot.tier, plot.potLevel);
    const lucky = (garden.activeBuffs?.luckyEnhanceCharges ?? 0) > 0 ? 25 : 0;
    const chancePct = Math.min(
      100,
      Math.round(enhanceSuccessBps(plot.potLevel, plot.potPityBps) / 100) + lucky,
    );
    return { goldCost, dustCost, chancePct };
  }, [garden.activeBuffs?.luckyEnhanceCharges, plot, plotPot]);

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
      PLANT_CATALOG.filter((p) => !p.isHybrid && p.tier >= garden.unlockedTiers).slice(
        0,
        4,
      ),
    [garden.unlockedTiers],
  );

  const currentFloorDecors = garden.floorDecors?.[activeTier] ?? [null, null, null];
  const activeTierName = TIER_CATALOG[activeTier]?.nameVi ?? `Tầng ${activeTier + 1}`;

  return (
    <div className="space-y-3 text-xs">
      {/* Compact Selected Plot Inspector */}
      <div className="sg-card flex flex-wrap items-center justify-between gap-2 p-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <SkyGardenPlotBadge plot={plot} size={56} />
          <div className="min-w-0">
            <p className="truncate font-black">
              Ô #{plot.plotIndex + 1} ·{' '}
              {plotPot ? `${plotPot.nameVi} +${plot.potLevel}` : 'Chưa đặt chậu'}
            </p>
            <p className="sg-muted text-[10.5px] font-bold">
              {plotPlant
                ? `${plotPlant.nameVi} (${Math.floor(plot.progress / 100)}%)${
                    plot.mutation !== 'none'
                      ? ` · ${mutationLabelVi(plot.mutation)}`
                      : ''
                  }`
                : plotPot
                  ? 'Sẵn sàng gieo hoặc vuốt gieo hàng loạt'
                  : 'Chọn chậu phép bên dưới'}
            </p>
            {plotGem ? (
              <p className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-black text-violet-600 dark:text-violet-300">
                <SkyGardenSprite cell={plotGem.sprite} size={14} />
                {plotGem.nameVi}
              </p>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap gap-1">
          {plot.plantId && plot.progress >= PROGRESS_MAX ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onAction({ type: 'harvest', plotIndex: plot.plotIndex })}
              className="sg-btn-3d sg-btn-3d--emerald min-h-[32px] px-2.5 py-1 text-[10.5px]"
            >
              Thu hoạch
            </button>
          ) : null}
          {plot.plantId && !plot.watered && plot.progress < PROGRESS_MAX ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onAction({ type: 'water', plotIndex: plot.plotIndex })}
              className="sg-btn-3d sg-btn-3d--sky min-h-[32px] px-2.5 py-1 text-[10.5px]"
            >
              Tưới
            </button>
          ) : null}
          {plot.pest !== 'none' ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onAction({ type: 'clear_pest', plotIndex: plot.plotIndex })}
              className="sg-btn-3d sg-btn-3d--rose min-h-[32px] px-2.5 py-1 text-[10.5px]"
            >
              Bắt sâu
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
              className="sg-btn-3d sg-btn-3d--emerald min-h-[32px] px-2.5 py-1 text-[10.5px]"
            >
              Gieo {selectedSeedSpec?.nameVi.split(' ').slice(0, 2).join(' ')}
            </button>
          ) : null}
          {plot.potId && plot.potLevel < MAX_POT_LEVEL && enhanceInfo ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onAction({ type: 'enhance_pot', plotIndex: plot.plotIndex })}
              className="sg-btn-3d sg-btn-3d--gold min-h-[32px] px-2.5 py-1 text-[10px]"
            >
              <SkyGardenSprite cell={TOOL_SPRITES.tool_enhance} size={15} />+
              {plot.potLevel + 1} ({enhanceInfo.chancePct}%)
            </button>
          ) : null}
        </div>
      </div>

      {/* Sub-Tabs: Seeds / 16 Pots / 4 Gems / 8 Decors / 8 Boosters */}
      <div className="sg-dock-tabs -mx-2 rounded-xl border border-[var(--sg-sheet-border)]">
        {(
          [
            { id: 'seeds', label: `Hạt (${unlockedPlants.length})`, sprite: PLANT_BY_ID.sunflower.sprite },
            { id: 'pots', label: `Chậu (${POT_CATALOG.length})`, sprite: POT_BY_ID.sky_ceramic.sprite },
            { id: 'gems', label: '4 Ngọc', sprite: GEM_BY_ID.gem_crystal.sprite },
            { id: 'decors', label: 'Trang Trí (8)', sprite: DECOR_BY_ID.cloud_windmill.sprite },
            { id: 'boosters', label: 'Vật Phẩm (8)', sprite: BOOSTER_BY_ID.auto_harvester_drone.sprite },
          ] as const
        ).map((sub) => (
          <button
            key={sub.id}
            type="button"
            data-active={subTab === sub.id}
            onClick={() => onSubTabChange(sub.id)}
            className="sg-dock-tab"
          >
            <SkyGardenSprite cell={sub.sprite} size={16} />
            <span>{sub.label}</span>
          </button>
        ))}
      </div>

      {subTab === 'seeds' ? (
        <div className="space-y-2.5">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {unlockedPlants.map((p) => {
              const owned = garden.seeds[p.id] ?? 0;
              const active = selectedSeedId === p.id;
              const rMeta = RARITY_META_VI[p.rarity];
              return (
                <div
                  key={p.id}
                  className={`sg-card-inner flex flex-col justify-between p-2 ${
                    active ? 'border-emerald-500 ring-1 ring-emerald-500/60' : rMeta.borderCls
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--sg-sheet-border)] bg-[var(--sg-sheet-card)]">
                      <SkyGardenSprite cell={p.sprite} size={42} alt={p.nameVi} />
                      <span className="absolute -right-1 -top-1 rounded-full bg-slate-900 px-1.5 py-0.5 font-mono text-[8.5px] font-black text-white">
                        x{owned}
                      </span>
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-black">{p.nameVi}</p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1">
                        <span className={`rounded px-1 py-0.5 text-[8.5px] font-black ${rMeta.badgeCls}`}>
                          {rMeta.labelVi}
                        </span>
                        <span className="sg-muted text-[9.5px] font-bold">
                          {p.growthSec}s · ~{p.baseSell.toLocaleString('vi-VN')}V
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="mt-2 flex gap-1">
                    <button
                      type="button"
                      onClick={() => onSelectSeed(p.id)}
                      className={`sg-btn-3d min-h-[28px] flex-1 py-0.5 text-[10px] ${
                        active ? 'sg-btn-3d--emerald' : 'sg-btn-3d--parchment'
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
                      className="sg-btn-3d sg-btn-3d--sky min-h-[28px] px-2 py-0.5 text-[10px]"
                    >
                      +3 ({(p.seedCost * 3).toLocaleString('vi-VN')}V)
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {lockedTeaserPlants.length > 0 ? (
            <div className="space-y-1.5 border-t border-[var(--sg-sheet-border)] pt-2">
              <p className="sg-muted text-[10px] font-black uppercase tracking-wider">
                Hoa hiếm sắp mở ở tầng mây cao hơn
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {lockedTeaserPlants.map((p) => (
                  <div
                    key={p.id}
                    className="sg-card-inner flex items-center gap-2 border-dashed p-1.5 opacity-80"
                  >
                    <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--sg-sheet-card)]">
                      <SkyGardenSprite cell={p.sprite} size={34} dimmed />
                      <Lock className="absolute bottom-0.5 right-0.5 h-3 w-3" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[10.5px] font-black">{p.nameVi}</p>
                      <p className="sg-muted text-[9.5px] font-bold">
                        Tầng {p.tier + 1} · {p.baseSell.toLocaleString('vi-VN')}V
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {subTab === 'pots' ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {POT_CATALOG.map((pot) => {
            const spare = garden.sparePots[pot.id] ?? 0;
            const inUse = plot.potId === pot.id;
            const losses = plot.potId
              ? [plot.potLevel > 0 ? `cấp +${plot.potLevel}` : '', plot.gemId ? 'ngọc đã gắn' : ''].filter(Boolean)
              : [];
            const confirmKey = `${plot.plotIndex}:${pot.id}`;
            const asking = potToConfirm === confirmKey;
            return (
              <div key={pot.id} className="sg-card-inner flex flex-col justify-between p-2">
                <div className="flex items-center gap-2">
                  <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--sg-sheet-border)] bg-[var(--sg-sheet-card)]">
                    <SkyGardenSprite cell={pot.sprite} size={44} alt={pot.nameVi} />
                    {spare > 0 ? (
                      <span className="absolute -right-1 -top-1 rounded-full bg-sky-600 px-1.5 py-0.5 font-mono text-[8.5px] font-black text-white">
                        x{spare}
                      </span>
                    ) : null}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-black">{pot.nameVi}</p>
                    <p className="sg-muted text-[9.5px] font-bold">
                      Tốc +{Math.round(pot.speedBps / 100)}% · ĐB +
                      {(pot.mutBps / 100).toFixed(1)}%
                    </p>
                    {pot.perkLabelVi ? (
                      <p className="truncate text-[9px] font-extrabold text-violet-600 dark:text-violet-300">
                        ✦ {pot.perkLabelVi}
                      </p>
                    ) : null}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy || Boolean(plot.plantId) || inUse}
                  onClick={() => {
                    if (losses.length > 0 && !asking) {
                      setPotToConfirm(confirmKey);
                      return;
                    }
                    setPotToConfirm(null);
                    onAction({ type: 'place_pot', plotIndex: plot.plotIndex, potId: pot.id });
                  }}
                  className={`sg-btn-3d ${asking ? 'sg-btn-3d--rose' : 'sg-btn-3d--sky'} mt-2 min-h-[30px] w-full py-1 text-[10px]`}
                >
                  {inUse
                    ? 'Đang dùng ở ô này'
                    : asking
                    ? `Mất ${losses.join(' và ')}. Vẫn thay?`
                    : spare > 0
                    ? `Đặt lên ô #${plot.plotIndex + 1}`
                    : `Mua & Đặt (${pot.cost.toLocaleString('vi-VN')}V)`}
                </button>
              </div>
            );
          })}
        </div>
      ) : null}

      {subTab === 'gems' ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {GEM_CATALOG.map((gem) => {
            const bag = garden.gemsBag[gem.id] ?? 0;
            const equipped = plot.gemId === gem.id;
            return (
              <div
                key={gem.id}
                className={`sg-card-inner flex flex-col justify-between p-2.5 ${
                  equipped ? 'border-violet-500 ring-1 ring-violet-500/50' : ''
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--sg-sheet-border)] bg-[var(--sg-sheet-card)]">
                    <SkyGardenSprite cell={gem.sprite} size={42} alt={gem.nameVi} />
                    {bag > 0 ? (
                      <span className="absolute -right-1 -top-1 rounded-full bg-violet-600 px-1.5 py-0.5 font-mono text-[8.5px] font-black text-white">
                        x{bag}
                      </span>
                    ) : null}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-black">{gem.nameVi}</p>
                    <p className="text-[10px] font-extrabold text-violet-600 dark:text-violet-300">
                      {gem.effectLabelVi}
                    </p>
                    <p className="sg-muted text-[9.5px] font-bold">
                      {gem.costGold}V hoặc {gem.costGems} Ngọc
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy || !plot.potId || equipped}
                  onClick={() =>
                    onAction({ type: 'inlay_gem', plotIndex: plot.plotIndex, gemId: gem.id })
                  }
                  className="sg-btn-3d sg-btn-3d--violet mt-2 min-h-[30px] w-full py-1 text-[10px]"
                >
                  {equipped ? 'Đang khảm' : `Khảm ô #${plot.plotIndex + 1}`}
                </button>
              </div>
            );
          })}
        </div>
      ) : null}

      {subTab === 'decors' ? (
        <div className="space-y-2.5">
          <div className="sg-card p-2.5">
            <p className="font-black">
              3 Vị Trí Trang Trí trên {activeTierName} (T{activeTier + 1})
            </p>
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              {Array.from({ length: DECORS_PER_TIER }, (_, slot) => {
                const dId = currentFloorDecors[slot];
                const dSpec = dId ? DECOR_BY_ID[dId] : null;
                return (
                  <div
                    key={slot}
                    className={`sg-card-inner flex flex-col items-center p-1.5 text-center ${
                      selectedDecorSlot === slot ? 'border-emerald-500 ring-1 ring-emerald-500/60' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectDecorSlot(slot)}
                      className="flex flex-col items-center"
                    >
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--sg-sheet-card)]">
                        {dSpec ? (
                          <SkyGardenSprite cell={dSpec.sprite} size={34} />
                        ) : (
                          <Sparkles className="h-4 w-4 opacity-45" aria-hidden="true" />
                        )}
                      </span>
                      <span className="mt-0.5 text-[9.5px] font-black">Ô #{slot + 1}</span>
                    </button>
                    {dSpec ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          onAction({ type: 'remove_decor', tierIndex: activeTier, decorSlot: slot })
                        }
                        className="mt-1 rounded bg-rose-600 px-1.5 py-0.5 text-[9px] font-black text-white"
                      >
                        Cất kho
                      </button>
                    ) : (
                      <span className="sg-muted text-[9px] font-bold">Trống</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            {DECOR_CATALOG.map((d) => {
              const bag = garden.decorsBag?.[d.id] ?? 0;
              return (
                <div
                  key={d.id}
                  className="sg-card-inner flex items-center justify-between gap-2 p-2"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--sg-sheet-border)] bg-[var(--sg-sheet-card)]">
                      <SkyGardenSprite cell={d.sprite} size={42} alt={d.nameVi} />
                      {bag > 0 ? (
                        <span className="absolute -right-1 -top-1 rounded-full bg-emerald-600 px-1.5 py-0.5 font-mono text-[8.5px] font-black text-white">
                          x{bag}
                        </span>
                      ) : null}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <p className="truncate font-black">{d.nameVi}</p>
                        <span
                          className={`rounded px-1 py-0.5 text-[8.5px] font-black ${
                            d.scope === 'global'
                              ? 'bg-violet-600 text-white'
                              : 'bg-sky-600/20 text-sky-700 dark:text-sky-300'
                          }`}
                        >
                          {d.scope === 'global' ? 'Toàn Vườn' : 'Cả Tầng'}
                        </span>
                      </div>
                      <p className="sg-muted text-[10px] font-bold">{d.effectLabelVi}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy || (bag <= 0 && garden.gold < d.cost)}
                    onClick={() =>
                      onAction({
                        type: 'place_decor',
                        tierIndex: activeTier,
                        decorSlot: selectedDecorSlot,
                        decorId: d.id,
                      })
                    }
                    className="sg-btn-3d sg-btn-3d--emerald min-h-[32px] shrink-0 px-2.5 py-1 text-[10px]"
                  >
                    {bag > 0
                      ? `Đặt #${selectedDecorSlot + 1}`
                      : `Mua & Đặt (${d.cost.toLocaleString('vi-VN')}V)`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {subTab === 'boosters' ? (
        <div className="space-y-1.5">
          {BOOSTER_CATALOG.map((b) => {
            const stock = garden.boostersBag?.[b.id] ?? 0;
            const needsPlot = b.targetKind === 'plot';
            const canUse =
              !needsPlot || (Boolean(plot.plantId) && plot.progress < PROGRESS_MAX);
            return (
              <div
                key={b.id}
                className="sg-card-inner flex items-center justify-between gap-2 p-2"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--sg-sheet-border)] bg-[var(--sg-sheet-card)]">
                    <SkyGardenSprite cell={b.sprite} size={42} alt={b.nameVi} />
                    {stock > 0 ? (
                      <span className="absolute -right-1 -top-1 rounded-full bg-emerald-600 px-1.5 py-0.5 font-mono text-[8.5px] font-black text-white">
                        x{stock}
                      </span>
                    ) : null}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-black">{b.nameVi}</p>
                    <p className="sg-muted text-[10px] leading-snug">{b.descVi}</p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy || !canUse}
                  onClick={() =>
                    onAction({
                      type: 'use_booster',
                      boosterId: b.id,
                      ...(needsPlot ? { plotIndex: plot.plotIndex } : {}),
                    })
                  }
                  className={`sg-btn-3d min-h-[32px] shrink-0 px-2.5 py-1 text-[10px] ${
                    b.id === 'auto_harvester_drone'
                      ? 'sg-btn-3d--gold'
                      : 'sg-btn-3d--violet'
                  }`}
                >
                  {stock > 0
                    ? `Dùng (x${stock})`
                    : `${b.costGold.toLocaleString('vi-VN')}V`}
                </button>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
