'use client';

import { CheckCircle2, HelpCircle, Lock, Sparkles } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import {
  HYBRID_PLANTS,
  HYBRID_RECIPE_BY_AB,
  MACHINE_BY_ID,
  MACHINE_CATALOG,
  PLANT_BY_ID,
  PLANT_CATALOG,
  PRODUCT_BY_ID,
  PRODUCT_CATALOG,
  PROP_SPRITES,
  UI_ICON_SPRITES,
} from '@/lib/minigame/skygarden/catalog';
import type {
  GardenActionPayload,
  SkyGardenState,
} from '@/lib/minigame/skygarden/types';

import {
  RARITY_META_VI,
  SkyGardenSprite,
} from '@/components/minigame/skygarden/SkyGardenSprite';

export interface SkyGardenWorkshopSheetProps {
  garden: SkyGardenState;
  busy: boolean;
  initialSubTab?: 'machines' | 'hybrid';
  onAction: (payload: GardenActionPayload) => void;
}

export function SkyGardenWorkshopSheet({
  garden,
  busy,
  initialSubTab = 'machines',
  onAction,
}: SkyGardenWorkshopSheetProps) {
  const [subTab, setSubTab] = useState<'machines' | 'hybrid'>(initialSubTab);
  const discoveredHybridCount = useMemo(
    () => HYBRID_PLANTS.filter((h) => garden.discoveredPlants[h.id]).length,
    [garden.discoveredPlants],
  );

  return (
    <div className="space-y-3 text-xs">
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          data-active={subTab === 'machines'}
          onClick={() => setSubTab('machines')}
          className="sg-dock-tab"
        >
          <SkyGardenSprite cell={MACHINE_BY_ID.juice_press.sprite} size={18} />
          <span>8 Xưởng Máy (24 Đặc Sản)</span>
        </button>
        <button
          type="button"
          data-active={subTab === 'hybrid'}
          onClick={() => setSubTab('hybrid')}
          className="sg-dock-tab"
        >
          <SkyGardenSprite cell={PROP_SPRITES.hybrid_bench} size={18} />
          <span>Lai Tạo ({discoveredHybridCount}/{HYBRID_PLANTS.length})</span>
        </button>
      </div>

      {subTab === 'machines' ? (
        <SkyGardenMachinesTab garden={garden} busy={busy} onAction={onAction} />
      ) : (
        <SkyGardenHybridTab
          garden={garden}
          discoveredHybridCount={discoveredHybridCount}
          busy={busy}
          onAction={onAction}
        />
      )}
    </div>
  );
}

export interface SkyGardenHybridTabProps {
  garden: SkyGardenState;
  discoveredHybridCount: number;
  busy: boolean;
  onAction: (payload: GardenActionPayload) => void;
}

export function SkyGardenHybridTab({
  garden,
  discoveredHybridCount,
  busy,
  onAction,
}: SkyGardenHybridTabProps) {
  const [parentA, setParentA] = useState<string>('sunflower');
  const [parentB, setParentB] = useState<string>('sun_rose');

  const selectableParents = useMemo(
    () =>
      PLANT_CATALOG.filter(
        (p) => !p.isHybrid || p.id === 'celestial_bonsai',
      ),
    [],
  );

  const matchedHybrid = useMemo(() => {
    if (!parentA || !parentB || parentA === parentB) return undefined;
    return HYBRID_RECIPE_BY_AB[`${parentA}+${parentB}`];
  }, [parentA, parentB]);

  const haveA = garden.crops[parentA] ?? 0;
  const haveB = garden.crops[parentB] ?? 0;
  const benchIdle =
    !garden.hybridBench.activeHybridId && !garden.hybridBench.readyHybridId;
  const canCustomBreed =
    Boolean(matchedHybrid) && haveA >= 1 && haveB >= 1 && benchIdle;

  const specA = PLANT_BY_ID[parentA];
  const specB = PLANT_BY_ID[parentB];
  const activeSpec = garden.hybridBench.activeHybridId
    ? PLANT_BY_ID[garden.hybridBench.activeHybridId]
    : undefined;
  const readySpec = garden.hybridBench.readyHybridId
    ? PLANT_BY_ID[garden.hybridBench.readyHybridId]
    : undefined;

  return (
    <div className="space-y-3">
      {/* Illustrated Hybrid Bench Banner */}
      <div className="sg-card p-3">
        <div className="flex items-center gap-3">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[var(--sg-sheet-border)] bg-[var(--sg-sheet-elevated)] shadow-sm">
            <SkyGardenSprite
              cell={PROP_SPRITES.hybrid_bench}
              size={48}
              alt="Bàn Lai Tạo"
            />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-black">
              Bàn Lai Tạo Bí Mật ({discoveredHybridCount}/{HYBRID_PLANTS.length})
            </p>
            {readySpec ? (
              <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-extrabold text-emerald-600 dark:text-emerald-300">
                  <SkyGardenSprite
                    cell={readySpec.sprite}
                    size={26}
                    alt={readySpec.nameVi}
                  />
                  Xong: 2x hạt {readySpec.nameVi}!
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onAction({ type: 'collect_hybrid' })}
                  className="sg-btn-3d sg-btn-3d--emerald min-h-[32px] px-3 py-1 text-[11px]"
                >
                  Nhận Hạt Lai
                </button>
              </div>
            ) : activeSpec ? (
              <div className="mt-1 flex items-center gap-2 font-bold text-sky-600 dark:text-sky-300">
                <SkyGardenSprite
                  cell={activeSpec.sprite}
                  size={26}
                  alt={activeSpec.nameVi}
                />
                <span>
                  Đang lai {activeSpec.nameVi} · Còn{' '}
                  {garden.hybridBench.remainingSec}s
                </span>
              </div>
            ) : (
              <p className="sg-muted mt-0.5 text-[10.5px] leading-snug">
                Chọn 1 Nông sản Cha + 1 Nông sản Mẹ bằng thẻ hình bên dưới (45s)
                để nhận 2 hạt giống lai & mở khóa mua vĩnh viễn!
              </p>
            )}
          </div>
        </div>

        {/* Live Visual Formula Bar */}
        <div className="sg-card-inner mt-2.5 flex flex-wrap items-center justify-between gap-2 p-2">
          <div className="flex items-center gap-1.5">
            <div className="flex flex-col items-center">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/50 bg-emerald-500/10">
                {specA ? (
                  <SkyGardenSprite cell={specA.sprite} size={34} alt={specA.nameVi} />
                ) : null}
              </span>
              <span className="sg-muted mt-0.5 text-[9.5px] font-black">
                Cha ({haveA}/1)
              </span>
            </div>
            <span className="text-sm font-black">+</span>
            <div className="flex flex-col items-center">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-500/50 bg-sky-500/10">
                {specB ? (
                  <SkyGardenSprite cell={specB.sprite} size={34} alt={specB.nameVi} />
                ) : null}
              </span>
              <span className="sg-muted mt-0.5 text-[9.5px] font-black">
                Mẹ ({haveB}/1)
              </span>
            </div>
            <span className="text-sm font-black">=</span>
            <div className="flex flex-col items-center">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-violet-500/50 bg-violet-500/10">
                {matchedHybrid ? (
                  <SkyGardenSprite
                    cell={matchedHybrid.sprite}
                    size={36}
                    alt={matchedHybrid.nameVi}
                    silhouette={!garden.discoveredPlants[matchedHybrid.id]}
                  />
                ) : (
                  <HelpCircle className="h-4 w-4 opacity-50" aria-hidden="true" />
                )}
              </span>
              <span className="mt-0.5 max-w-[84px] truncate text-[9.5px] font-black">
                {matchedHybrid
                  ? garden.discoveredPlants[matchedHybrid.id]
                    ? matchedHybrid.nameVi
                    : 'Giống Bí Mật!'
                  : 'Chưa khớp'}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={busy || !canCustomBreed}
            onClick={() => onAction({ type: 'start_hybrid', parentA, parentB })}
            className="sg-btn-3d sg-btn-3d--violet min-h-[34px] px-3 py-1 text-[11px]"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Lai Ngay</span>
          </button>
        </div>
      </div>

      {/* Visual Crop Tile Pickers (ZERO <select>!) */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {(
          [
            {
              label: 'Chọn Nông Sản Cha',
              selected: parentA,
              onSelect: setParentA,
              accent: 'border-emerald-500 ring-1 ring-emerald-500/50',
            },
            {
              label: 'Chọn Nông Sản Mẹ',
              selected: parentB,
              onSelect: setParentB,
              accent: 'border-sky-500 ring-1 ring-sky-500/50',
            },
          ] as const
        ).map((picker) => (
          <div key={picker.label} className="sg-card p-2">
            <p className="mb-1.5 text-[10.5px] font-black">{picker.label}</p>
            <div className="grid max-h-[148px] grid-cols-4 gap-1 overflow-y-auto pr-0.5">
              {selectableParents.map((p) => {
                const qty = garden.crops[p.id] ?? 0;
                const isSel = picker.selected === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    title={`${p.nameVi} (Kho: ${qty})`}
                    onClick={() => picker.onSelect(p.id)}
                    className={`sg-card-inner relative flex flex-col items-center p-1 transition ${
                      isSel ? picker.accent : ''
                    }`}
                  >
                    <SkyGardenSprite
                      cell={p.sprite}
                      size={28}
                      alt={p.nameVi}
                      dimmed={qty === 0}
                    />
                    <span
                      className={`mt-0.5 rounded px-1 font-mono text-[8.5px] font-black ${
                        qty > 0 ? 'bg-emerald-600 text-white' : 'opacity-55'
                      }`}
                    >
                      x{qty}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* 12 Secret Hybrids Recipe Cards */}
      <div className="space-y-1.5">
        <p className="text-[11px] font-black uppercase tracking-wide">
          12 Công Thức Giống Lai Quý & Thần Thoại
        </p>
        <div className="grid grid-cols-1 gap-2">
          {HYBRID_PLANTS.map((h) => {
            const a = h.parentA ?? '';
            const b = h.parentB ?? '';
            const specPa = PLANT_BY_ID[a];
            const specPb = PLANT_BY_ID[b];
            const havePa = garden.crops[a] ?? 0;
            const havePb = garden.crops[b] ?? 0;
            const discovered = Boolean(garden.discoveredPlants[h.id]);
            const canQuickBreed = havePa >= 1 && havePb >= 1 && benchIdle;
            const rMeta = RARITY_META_VI[h.rarity];

            return (
              <div
                key={h.id}
                className={`sg-card-inner flex flex-wrap items-center justify-between gap-2 p-2 ${
                  discovered ? 'border-emerald-500/60' : ''
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--sg-sheet-border)] bg-[var(--sg-sheet-card)]">
                    <SkyGardenSprite
                      cell={h.sprite}
                      size={38}
                      alt={h.nameVi}
                      dimmed={!discovered}
                    />
                    {discovered ? (
                      <CheckCircle2
                        className="absolute -right-1 -top-1 h-4 w-4 rounded-full bg-white text-emerald-600"
                        aria-hidden="true"
                      />
                    ) : null}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <p className="truncate font-black">{h.nameVi}</p>
                      <span
                        className={`rounded px-1 py-0.5 text-[8.5px] font-black ${rMeta.badgeCls}`}
                      >
                        {rMeta.labelVi}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px] font-bold">
                      {specPa ? (
                        <span className="inline-flex items-center gap-0.5 rounded bg-[var(--sg-sheet-card)] px-1 py-0.5">
                          <SkyGardenSprite cell={specPa.sprite} size={16} />
                          <span className={havePa >= 1 ? 'text-emerald-600 dark:text-emerald-300' : 'sg-muted'}>
                            {havePa}/1
                          </span>
                        </span>
                      ) : null}
                      <span>+</span>
                      {specPb ? (
                        <span className="inline-flex items-center gap-0.5 rounded bg-[var(--sg-sheet-card)] px-1 py-0.5">
                          <SkyGardenSprite cell={specPb.sprite} size={16} />
                          <span className={havePb >= 1 ? 'text-emerald-600 dark:text-emerald-300' : 'sg-muted'}>
                            {havePb}/1
                          </span>
                        </span>
                      ) : null}
                      <span className="sg-muted">· ~{h.baseSell.toLocaleString('vi-VN')}V</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy || !canQuickBreed}
                  onClick={() => {
                    setParentA(a);
                    setParentB(b);
                    onAction({ type: 'start_hybrid', parentA: a, parentB: b });
                  }}
                  className="sg-btn-3d sg-btn-3d--emerald min-h-[30px] shrink-0 px-2.5 py-1 text-[10.5px]"
                >
                  Lai
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export interface SkyGardenMachinesTabProps {
  garden: SkyGardenState;
  busy: boolean;
  onAction: (payload: GardenActionPayload) => void;
}

export function SkyGardenMachinesTab({
  garden,
  busy,
  onAction,
}: SkyGardenMachinesTabProps) {
  return (
    <div className="space-y-2.5">
      {MACHINE_CATALOG.map((m) => {
        const ms = garden.machines[m.id];
        const owned = Boolean(ms?.owned);
        const recipes = PRODUCT_CATALOG.filter((pr) => pr.machineId === m.id);
        const activeProd = ms?.activeRecipeId
          ? PRODUCT_BY_ID[ms.activeRecipeId]
          : undefined;
        const readyProd = ms?.readyOutputId
          ? PRODUCT_BY_ID[ms.readyOutputId]
          : undefined;

        return (
          <div key={m.id} className="sg-card space-y-2 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[var(--sg-sheet-border)] bg-[var(--sg-sheet-elevated)]">
                  <SkyGardenSprite
                    cell={m.sprite}
                    size={50}
                    alt={m.nameVi}
                    dimmed={!owned}
                  />
                  {!owned ? (
                    <span className="absolute bottom-0.5 right-0.5 rounded-full bg-slate-900/85 p-1 text-yellow-300">
                      <Lock className="h-3 w-3" aria-hidden="true" />
                    </span>
                  ) : null}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-black">{m.nameVi}</p>
                  {owned ? (
                    readyProd ? (
                      <p className="mt-0.5 inline-flex items-center gap-1 font-extrabold text-emerald-600 dark:text-emerald-300">
                        <SkyGardenSprite cell={readyProd.sprite} size={22} />
                        Xong: {readyProd.nameVi}!
                      </p>
                    ) : activeProd ? (
                      <p className="mt-0.5 inline-flex items-center gap-1 font-bold text-sky-600 dark:text-sky-300">
                        <SkyGardenSprite cell={activeProd.sprite} size={22} />
                        Đang nấu {activeProd.nameVi} ({ms?.remainingSec}s)
                      </p>
                    ) : (
                      <p className="sg-muted text-[10.5px]">
                        Rảnh · Chọn đặc sản bên dưới để chế biến
                      </p>
                    )
                  ) : (
                    <p className="sg-muted mt-0.5 inline-flex items-center gap-1 text-[10.5px] font-bold">
                      <SkyGardenSprite cell={UI_ICON_SPRITES.icon_gold} size={14} />
                      Mở xưởng: {m.cost.toLocaleString('vi-VN')}V (Tầng {m.tier + 1})
                    </p>
                  )}
                </div>
              </div>

              {!owned ? (
                <button
                  type="button"
                  disabled={busy || garden.gold < m.cost}
                  onClick={() => onAction({ type: 'buy_machine', machineId: m.id })}
                  className="sg-btn-3d sg-btn-3d--sky min-h-[34px] shrink-0 px-3 py-1 text-[11px]"
                >
                  Mua {m.cost.toLocaleString('vi-VN')}V
                </button>
              ) : readyProd ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onAction({ type: 'collect_craft', machineId: m.id })}
                  className="sg-btn-3d sg-btn-3d--emerald min-h-[34px] shrink-0 px-3 py-1 text-[11px]"
                >
                  Nhận Đặc Sản
                </button>
              ) : null}
            </div>

            <div className="space-y-1.5">
              {recipes.map((pr) => {
                const stock = garden.products[pr.id] ?? 0;
                const canCraft =
                  owned &&
                  !ms?.activeRecipeId &&
                  !ms?.readyOutputId &&
                  Object.entries(pr.ingredients).every(
                    ([cid, need]) => (garden.crops[cid] ?? 0) >= need,
                  );

                return (
                  <div
                    key={pr.id}
                    className="sg-card-inner flex flex-wrap items-center justify-between gap-2 p-2"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--sg-sheet-border)] bg-[var(--sg-sheet-card)]">
                        <SkyGardenSprite
                          cell={pr.sprite}
                          size={38}
                          alt={pr.nameVi}
                          dimmed={!owned}
                        />
                        {stock > 0 ? (
                          <span className="absolute -right-1 -top-1 rounded-full bg-emerald-600 px-1.5 py-0.5 font-mono text-[9px] font-black text-white">
                            x{stock}
                          </span>
                        ) : null}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-black">{pr.nameVi}</p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1">
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-extrabold text-emerald-600 dark:text-emerald-300">
                            <SkyGardenSprite cell={UI_ICON_SPRITES.icon_gold} size={12} />
                            {pr.baseSell.toLocaleString('vi-VN')}V · {pr.craftSec}s
                          </span>
                          {Object.entries(pr.ingredients).map(([cid, need]) => {
                            const ing = PLANT_BY_ID[cid];
                            const have = garden.crops[cid] ?? 0;
                            return (
                              <span
                                key={cid}
                                title={ing?.nameVi ?? cid}
                                className="inline-flex items-center gap-0.5 rounded border border-[var(--sg-sheet-border)] bg-[var(--sg-sheet-card)] px-1 py-0.5 text-[9.5px] font-bold"
                              >
                                {ing ? <SkyGardenSprite cell={ing.sprite} size={16} /> : null}
                                <span
                                  className={
                                    have >= need
                                      ? 'text-emerald-600 dark:text-emerald-300'
                                      : 'sg-muted'
                                  }
                                >
                                  {have}/{need}
                                </span>
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {owned ? (
                      <button
                        type="button"
                        disabled={busy || !canCraft}
                        onClick={() => onAction({ type: 'start_craft', recipeId: pr.id })}
                        className="sg-btn-3d sg-btn-3d--emerald min-h-[30px] shrink-0 px-2.5 py-1 text-[10.5px]"
                      >
                        Chế tạo
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
