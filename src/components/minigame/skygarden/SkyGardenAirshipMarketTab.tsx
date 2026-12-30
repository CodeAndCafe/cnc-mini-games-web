'use client';

import { CheckCircle2, TrendingDown, TrendingUp } from 'lucide-react';
import React, { useMemo } from 'react';

import {
  mutationLabelVi,
  PLANT_BY_ID,
  PRODUCT_BY_ID,
  PROP_SPRITES,
  UI_ICON_SPRITES,
} from '@/lib/minigame/skygarden/catalog';
import { marketPriceMultBps } from '@/lib/minigame/skygarden/engine';
import type {
  GardenActionPayload,
  SkyGardenState,
  SpriteCell,
} from '@/lib/minigame/skygarden/types';

import { SkyGardenSprite } from '@/components/minigame/skygarden/SkyGardenSprite';

export interface SkyGardenAirshipMarketTabProps {
  garden: SkyGardenState;
  busy: boolean;
  onAction: (payload: GardenActionPayload) => void;
}

interface SellableRow {
  key: string;
  itemId: string;
  kind: 'crop' | 'rare_crop' | 'product';
  nameVi: string;
  qty: number;
  unitPrice: number;
  multPct: number;
  sprite: SpriteCell;
  mutation?: string;
}

export function SkyGardenAirshipMarketTab({
  garden,
  busy,
  onAction,
}: SkyGardenAirshipMarketTabProps) {
  const sellableEntries = useMemo<SellableRow[]>(() => {
    const rows: SellableRow[] = [];
    for (const [id, qty] of Object.entries(garden.crops)) {
      const spec = PLANT_BY_ID[id];
      if (qty <= 0 || !spec) continue;
      const multBps = marketPriceMultBps(garden.gardenSeed, garden.marketEpoch, id);
      rows.push({
        key: `crop:${id}`,
        itemId: id,
        kind: 'crop',
        nameVi: spec.nameVi,
        qty,
        unitPrice: Math.max(1, Math.floor((spec.baseSell * multBps) / 10000)),
        multPct: Math.round(multBps / 100),
        sprite: spec.sprite,
      });
    }
    for (const [rk, qty] of Object.entries(garden.rareCrops)) {
      if (qty <= 0) continue;
      const [plantId, mut] = rk.split(':');
      const spec = PLANT_BY_ID[plantId];
      if (!spec) continue;
      const multBps = marketPriceMultBps(
        garden.gardenSeed,
        garden.marketEpoch,
        plantId,
      );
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
        sprite: spec.sprite,
        mutation: mut,
      });
    }
    for (const [id, qty] of Object.entries(garden.products)) {
      const spec = PRODUCT_BY_ID[id];
      if (qty <= 0 || !spec) continue;
      const multBps = marketPriceMultBps(garden.gardenSeed, garden.marketEpoch, id);
      rows.push({
        key: `prod:${id}`,
        itemId: id,
        kind: 'product',
        nameVi: spec.nameVi,
        qty,
        unitPrice: Math.max(1, Math.floor((spec.baseSell * multBps) / 10000)),
        multPct: Math.round(multBps / 100),
        sprite: spec.sprite,
      });
    }
    return rows.sort((a, b) => b.multPct - a.multPct);
  }, [
    garden.crops,
    garden.gardenSeed,
    garden.marketEpoch,
    garden.products,
    garden.rareCrops,
  ]);

  return (
    <div className="space-y-3">
      {/* Illustrated Airship Banner & 3 Cargo Crates */}
      <div className="space-y-2.5 rounded-2xl border border-sky-500/35 bg-sky-500/10 p-3">
        <div className="flex items-center gap-3">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-sky-400/45 bg-[var(--surface-card)] shadow-sm">
            <SkyGardenSprite
              cell={PROP_SPRITES.airship}
              size={56}
              alt="Khinh Khí Cầu"
            />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-black text-[var(--ink-primary)]">
              Khinh Khí Cầu Chuyến #{garden.airship.orderSeq}
            </p>
            <p className="text-[11px] text-[var(--ink-secondary)]">
              Chất đủ 3 kiện hàng để phóng tàu nhận Rương Lớn:
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] font-black">
              <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--surface-card)] px-2 py-0.5 text-emerald-700 dark:text-emerald-300">
                <SkyGardenSprite cell={UI_ICON_SPRITES.icon_gold} size={15} />+
                {garden.airship.grandRewardGold}
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--surface-card)] px-2 py-0.5 text-sky-700 dark:text-sky-300">
                <SkyGardenSprite cell={UI_ICON_SPRITES.icon_stardust} size={15} />+
                {garden.airship.grandRewardStarDust}
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--surface-card)] px-2 py-0.5 text-violet-700 dark:text-violet-300">
                <SkyGardenSprite cell={UI_ICON_SPRITES.icon_sky_gem} size={15} />+
                {garden.airship.grandRewardGems}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2">
          {garden.airship.crates.map((crate) => {
            const spec =
              crate.itemKind === 'product'
                ? PRODUCT_BY_ID[crate.itemId]
                : PLANT_BY_ID[crate.itemId];
            const itemName = spec?.nameVi ?? crate.itemId;
            const have =
              crate.itemKind === 'product'
                ? (garden.products[crate.itemId] ?? 0)
                : (garden.crops[crate.itemId] ?? 0);
            const ready = !crate.fulfilled && have >= crate.quantity;

            return (
              <div
                key={crate.crateIndex}
                className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 ${
                  crate.fulfilled
                    ? 'border-emerald-500/45 bg-emerald-500/10'
                    : ready
                      ? 'border-sky-500 bg-[var(--surface-card)] ring-1 ring-sky-500/40'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-card)]'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]">
                    <SkyGardenSprite
                      cell={spec ? spec.sprite : UI_ICON_SPRITES.icon_crate}
                      size={42}
                      alt={itemName}
                    />
                    <span className="absolute -bottom-1 -right-1 rounded-md border border-white/60 bg-[var(--surface-card)] p-0.5 shadow-sm">
                      <SkyGardenSprite cell={UI_ICON_SPRITES.icon_crate} size={16} />
                    </span>
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-black text-[var(--ink-primary)]">
                      Kiện #{crate.crateIndex + 1}: {itemName} ({have}/{crate.quantity})
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[10px] font-bold text-[var(--ink-secondary)]">
                      <span className="inline-flex items-center gap-0.5">
                        <SkyGardenSprite cell={UI_ICON_SPRITES.icon_gold} size={13} />+
                        {crate.rewardGold}
                      </span>
                      <span className="inline-flex items-center gap-0.5">
                        <SkyGardenSprite cell={UI_ICON_SPRITES.icon_stardust} size={13} />+
                        {crate.rewardStarDust}
                      </span>
                      <span>+{crate.rewardXp} XP</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy || crate.fulfilled || have < crate.quantity}
                  onClick={() =>
                    onAction({ type: 'fulfill_airship', crateIndex: crate.crateIndex })
                  }
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-sky-600 px-3 py-1.5 font-black text-white hover:bg-sky-500 disabled:opacity-40"
                >
                  {crate.fulfilled ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Đã chất</span>
                    </>
                  ) : (
                    <span>Giao kiện</span>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Dynamic Sky Market with Painted Crop/Product Sprites */}
      <div className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="inline-flex items-center gap-1.5 font-black text-[var(--ink-primary)]">
            <SkyGardenSprite cell={UI_ICON_SPRITES.icon_gold} size={20} />
            Chợ Trời Động (Chu kỳ 5 phút · 70% - 155%)
          </p>
        </div>

        {sellableEntries.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--surface-card)] p-3 text-center text-[11px] text-[var(--ink-secondary)]">
            Kho nông sản và đặc sản đang trống. Thu hoạch hoa chín hoặc chế biến
            ở Xưởng Máy để bán giá đỉnh!
          </p>
        ) : (
          <div className="space-y-1.5">
            {sellableEntries.map((row) => {
              const hot = row.multPct >= 115;
              const low = row.multPct < 90;
              return (
                <div
                  key={row.key}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-2"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]">
                      <SkyGardenSprite
                        cell={row.sprite}
                        size={40}
                        alt={row.nameVi}
                      />
                      <span className="absolute -right-1 -top-1 rounded-full bg-slate-900 px-1.5 py-0.5 font-mono text-[9px] font-black text-white">
                        x{row.qty}
                      </span>
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-black text-[var(--ink-primary)]">
                        {row.nameVi}
                      </p>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-black text-emerald-700 dark:text-emerald-300">
                          <SkyGardenSprite cell={UI_ICON_SPRITES.icon_gold} size={13} />
                          {row.unitPrice}V
                        </span>
                        <span
                          className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-black ${
                            hot
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : low
                                ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                : 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                          }`}
                        >
                          {low ? (
                            <TrendingDown className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <TrendingUp className="h-3 w-3" aria-hidden="true" />
                          )}
                          {(row.multPct / 100).toFixed(2)}x
                        </span>
                      </div>
                    </div>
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
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-emerald-600 px-2.5 py-1.5 font-black text-white hover:bg-emerald-500 disabled:opacity-40"
                  >
                    <SkyGardenSprite cell={UI_ICON_SPRITES.icon_gold} size={15} />
                    <span>+{(row.unitPrice * row.qty).toLocaleString('vi-VN')}V</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
