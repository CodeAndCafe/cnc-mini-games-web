'use client';

import { CheckCircle2, HelpCircle, Lock, Sparkles } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import {
  HYBRID_PLANTS,
  HYBRID_RECIPE_BY_AB,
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

import { SkyGardenSprite } from '@/components/minigame/skygarden/SkyGardenSprite';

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

  const basePlants = useMemo(
    () => PLANT_CATALOG.filter((p) => !p.isHybrid),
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
      <div className="rounded-2xl border border-violet-500/35 bg-violet-500/10 p-3">
        <div className="flex items-center gap-3">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-violet-400/40 bg-[var(--surface-card)] shadow-sm">
            <SkyGardenSprite
              cell={PROP_SPRITES.hybrid_bench}
              size={54}
              alt="Bàn Lai Tạo"
            />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-black text-[var(--ink-primary)]">
              Bàn Lai Tạo Giống Bí Mật ({discoveredHybridCount}/8)
            </p>
            {readySpec ? (
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-extrabold text-emerald-700 dark:text-emerald-300">
                  <SkyGardenSprite
                    cell={readySpec.sprite}
                    size={28}
                    alt={readySpec.nameVi}
                  />
                  Hoàn tất: 2x hạt {readySpec.nameVi}!
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onAction({ type: 'collect_hybrid' })}
                  className="rounded-xl bg-emerald-600 px-3 py-1.5 font-black text-white shadow-sm hover:bg-emerald-500 disabled:opacity-50"
                >
                  Nhận Hạt Lai
                </button>
              </div>
            ) : activeSpec ? (
              <div className="mt-1.5 flex items-center gap-2 font-bold text-sky-700 dark:text-sky-300">
                <SkyGardenSprite
                  cell={activeSpec.sprite}
                  size={28}
                  alt={activeSpec.nameVi}
                />
                <span>
                  Đang lai tạo {activeSpec.nameVi} · Còn{' '}
                  {garden.hybridBench.remainingSec}s
                </span>
              </div>
            ) : (
              <p className="mt-1 text-[11px] leading-snug text-[var(--ink-secondary)]">
                Chọn 1 Nông sản Cha + 1 Nông sản Mẹ bằng hình bên dưới (45s) để
                nhận 2 hạt giống bí mật & mở khóa mua vĩnh viễn!
              </p>
            )}
          </div>
        </div>

        {/* Live Visual Breeding Formula Bar */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-2.5">
          <div className="flex items-center gap-2">
            <div className="flex flex-col items-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/10">
                {specA ? (
                  <SkyGardenSprite
                    cell={specA.sprite}
                    size={36}
                    alt={specA.nameVi}
                  />
                ) : null}
              </span>
              <span className="mt-0.5 text-[10px] font-black text-[var(--ink-secondary)]">
                Cha ({haveA}/1)
              </span>
            </div>
            <span className="text-sm font-black text-violet-600 dark:text-violet-300">
              +
            </span>
            <div className="flex flex-col items-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-sky-500/40 bg-sky-500/10">
                {specB ? (
                  <SkyGardenSprite
                    cell={specB.sprite}
                    size={36}
                    alt={specB.nameVi}
                  />
                ) : null}
              </span>
              <span className="mt-0.5 text-[10px] font-black text-[var(--ink-secondary)]">
                Mẹ ({haveB}/1)
              </span>
            </div>
            <span className="text-sm font-black text-emerald-600 dark:text-emerald-300">
              =
            </span>
            <div className="flex flex-col items-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-violet-500/40 bg-violet-500/12">
                {matchedHybrid ? (
                  <SkyGardenSprite
                    cell={matchedHybrid.sprite}
                    size={38}
                    alt={matchedHybrid.nameVi}
                    silhouette={!garden.discoveredPlants[matchedHybrid.id]}
                  />
                ) : (
                  <HelpCircle
                    className="h-5 w-5 text-[var(--ink-muted)]"
                    aria-hidden="true"
                  />
                )}
              </span>
              <span className="mt-0.5 max-w-[96px] truncate text-[10px] font-black text-[var(--ink-primary)]">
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
            onClick={() =>
              onAction({ type: 'start_hybrid', parentA, parentB })
            }
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 font-black text-white shadow-sm hover:bg-violet-500 disabled:opacity-40"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Lai Ngay</span>
          </button>
        </div>
      </div>

      {/* Clickable Illustrated Crop Tile Pickers (Parent A & Parent B) */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {(
          [
            {
              label: 'Chọn Nông Sản Cha',
              selected: parentA,
              onSelect: setParentA,
              accent: 'border-emerald-500 bg-emerald-500/12',
            },
            {
              label: 'Chọn Nông Sản Mẹ',
              selected: parentB,
              onSelect: setParentB,
              accent: 'border-sky-500 bg-sky-500/12',
            },
          ] as const
        ).map((picker) => (
          <div
            key={picker.label}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2.5"
          >
            <p className="mb-1.5 text-[11px] font-black text-[var(--ink-primary)]">
              {picker.label}
            </p>
            <div className="grid grid-cols-4 gap-1.5">
              {basePlants.map((p) => {
                const qty = garden.crops[p.id] ?? 0;
                const isSel = picker.selected === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    title={`${p.nameVi} (Kho: ${qty})`}
                    onClick={() => picker.onSelect(p.id)}
                    className={`relative flex flex-col items-center rounded-xl border p-1 transition ${
                      isSel
                        ? picker.accent
                        : 'border-[var(--border-subtle)] bg-[var(--surface-card)] hover:border-emerald-400/60'
                    }`}
                  >
                    <SkyGardenSprite
                      cell={p.sprite}
                      size={32}
                      alt={p.nameVi}
                      dimmed={qty === 0}
                    />
                    <span
                      className={`mt-0.5 rounded px-1 font-mono text-[9px] font-black ${
                        qty > 0
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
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

      {/* 8-Hybrid Discovery Grid (Visual Recipe Hints) */}
      <div className="space-y-1.5">
        <p className="text-[11px] font-black uppercase tracking-wider text-violet-700 dark:text-violet-300">
          8 Công Thức Giống Lai Quý Hiếm
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {HYBRID_PLANTS.map((h) => {
            const a = h.parentA ?? '';
            const b = h.parentB ?? '';
            const specPa = PLANT_BY_ID[a];
            const specPb = PLANT_BY_ID[b];
            const havePa = garden.crops[a] ?? 0;
            const havePb = garden.crops[b] ?? 0;
            const discovered = Boolean(garden.discoveredPlants[h.id]);
            const canQuickBreed = havePa >= 1 && havePb >= 1 && benchIdle;

            return (
              <div
                key={h.id}
                className={`flex flex-col justify-between rounded-xl border p-2.5 ${
                  discovered
                    ? 'border-emerald-500/45 bg-emerald-500/10'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)]">
                    <SkyGardenSprite
                      cell={h.sprite}
                      size={42}
                      alt={h.nameVi}
                      dimmed={!discovered}
                    />
                    {discovered ? (
                      <CheckCircle2
                        className="absolute -right-1 -top-1 h-4 w-4 rounded-full bg-white text-emerald-600 dark:bg-slate-900"
                        aria-hidden="true"
                      />
                    ) : null}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-black text-[var(--ink-primary)]">
                      {h.nameVi}
                    </p>
                    <p className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                      <SkyGardenSprite cell={UI_ICON_SPRITES.icon_gold} size={14} />
                      Bán ~{h.baseSell}V
                    </p>
                  </div>
                </div>

                {/* Visual Parent Recipe Row */}
                <div className="mt-2 flex items-center justify-between gap-1.5 border-t border-[var(--border-subtle)] pt-2">
                  <div className="flex items-center gap-1">
                    {specPa ? (
                      <span
                        title={`${specPa.nameVi} (${havePa}/1)`}
                        className="inline-flex items-center gap-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-1.5 py-0.5 text-[10px] font-bold"
                      >
                        <SkyGardenSprite cell={specPa.sprite} size={20} />
                        <span className={havePa >= 1 ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--ink-muted)]'}>
                          {havePa}/1
                        </span>
                      </span>
                    ) : null}
                    <span className="font-black text-[var(--ink-muted)]">+</span>
                    {specPb ? (
                      <span
                        title={`${specPb.nameVi} (${havePb}/1)`}
                        className="inline-flex items-center gap-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-1.5 py-0.5 text-[10px] font-bold"
                      >
                        <SkyGardenSprite cell={specPb.sprite} size={20} />
                        <span className={havePb >= 1 ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--ink-muted)]'}>
                          {havePb}/1
                        </span>
                      </span>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    disabled={busy || !canQuickBreed}
                    onClick={() => {
                      setParentA(a);
                      setParentB(b);
                      onAction({ type: 'start_hybrid', parentA: a, parentB: b });
                    }}
                    className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-black text-white hover:bg-emerald-500 disabled:opacity-40"
                  >
                    Lai
                  </button>
                </div>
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
    <div className="space-y-3">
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
          <div
            key={m.id}
            className={`space-y-2.5 rounded-2xl border p-3 ${
              owned
                ? 'border-emerald-500/35 bg-[var(--surface-elevated)]'
                : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]'
            }`}
          >
            {/* Machine Header with 64px Painted Sprite */}
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex min-w-0 items-center gap-3">
                <span className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-sm">
                  <SkyGardenSprite
                    cell={m.sprite}
                    size={58}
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
                  <p className="truncate font-black text-[var(--ink-primary)]">
                    {m.nameVi}
                  </p>
                  {owned ? (
                    readyProd ? (
                      <p className="mt-0.5 inline-flex items-center gap-1.5 font-extrabold text-emerald-700 dark:text-emerald-300">
                        <SkyGardenSprite cell={readyProd.sprite} size={24} />
                        Xong: {readyProd.nameVi}!
                      </p>
                    ) : activeProd ? (
                      <p className="mt-0.5 inline-flex items-center gap-1.5 font-bold text-sky-700 dark:text-sky-300">
                        <SkyGardenSprite cell={activeProd.sprite} size={24} />
                        Đang nấu {activeProd.nameVi} ({ms?.remainingSec}s)
                      </p>
                    ) : (
                      <p className="text-[11px] text-[var(--ink-secondary)]">
                        Đang rảnh · Chọn đặc sản bên dưới để chế biến
                      </p>
                    )
                  ) : (
                    <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-bold text-[var(--ink-secondary)]">
                      <SkyGardenSprite cell={UI_ICON_SPRITES.icon_gold} size={15} />
                      Mở xưởng: {m.cost.toLocaleString('vi-VN')} Vàng
                    </p>
                  )}
                </div>
              </div>

              {!owned ? (
                <button
                  type="button"
                  disabled={busy || garden.gold < m.cost}
                  onClick={() => onAction({ type: 'buy_machine', machineId: m.id })}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-sky-600 px-3 py-2 font-black text-white shadow-sm hover:bg-sky-500 disabled:opacity-40"
                >
                  <SkyGardenSprite cell={UI_ICON_SPRITES.icon_gold} size={15} />
                  Mua {m.cost}V
                </button>
              ) : readyProd ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onAction({ type: 'collect_craft', machineId: m.id })}
                  className="shrink-0 rounded-xl bg-emerald-600 px-3 py-2 font-black text-white shadow-sm hover:bg-emerald-500"
                >
                  Nhận Đặc Sản
                </button>
              ) : null}
            </div>

            {/* 3 Product Recipe Cards with 48px Painted Product Sprites */}
            <div className="grid grid-cols-1 gap-2">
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
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-2"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-emerald-500/25 bg-[var(--surface-elevated)]">
                        <SkyGardenSprite
                          cell={pr.sprite}
                          size={44}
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
                        <p className="truncate font-black text-[var(--ink-primary)]">
                          {pr.nameVi}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300">
                            <SkyGardenSprite
                              cell={UI_ICON_SPRITES.icon_gold}
                              size={13}
                            />
                            {pr.baseSell}V · {pr.craftSec}s
                          </span>
                          {Object.entries(pr.ingredients).map(([cid, need]) => {
                            const ing = PLANT_BY_ID[cid];
                            const have = garden.crops[cid] ?? 0;
                            return (
                              <span
                                key={cid}
                                title={ing?.nameVi ?? cid}
                                className={`inline-flex items-center gap-0.5 rounded-md border px-1 py-0.5 text-[10px] font-bold ${
                                  have >= need
                                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                    : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)]'
                                }`}
                              >
                                {ing ? (
                                  <SkyGardenSprite cell={ing.sprite} size={18} />
                                ) : null}
                                <span>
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
                        onClick={() =>
                          onAction({ type: 'start_craft', recipeId: pr.id })
                        }
                        className="shrink-0 rounded-xl bg-emerald-600 px-3 py-1.5 font-black text-white hover:bg-emerald-500 disabled:opacity-40"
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
