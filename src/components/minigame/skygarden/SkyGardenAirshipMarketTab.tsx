'use client';

import { CheckCircle2, Flame, Timer, TrendingDown, TrendingUp } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import {
  BOOSTER_BY_ID,
  DECOR_BY_ID,
  mutationLabelVi,
  mutationValueMultiplierBps,
  PLANT_BY_ID,
  POT_BY_ID,
  PRODUCT_BY_ID,
  PROP_SPRITES,
  SPECIAL_ICON_SPRITES,
  UI_ICON_SPRITES,
} from '@/lib/minigame/skygarden/catalog';
import {
  activeVisitorAt,
  isMarketHotDeal,
  marketHotDealsAt,
  marketPriceMultBps,
} from '@/lib/minigame/skygarden/engine';
import type {
  GardenActionPayload,
  MutationTier,
  SkyGardenState,
  SpriteCell,
} from '@/lib/minigame/skygarden/types';

import { SkyGardenSprite } from '@/components/minigame/skygarden/SkyGardenSprite';

export type AirshipSubTab = 'airship' | 'market' | 'visitor';

export interface SkyGardenAirshipMarketTabProps {
  garden: SkyGardenState;
  nowSec: number;
  busy: boolean;
  initialSubTab?: AirshipSubTab;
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
  hotDeal: boolean;
  sprite: SpriteCell;
  mutation?: string;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function SkyGardenAirshipMarketTab({
  garden,
  nowSec,
  busy,
  initialSubTab = 'airship',
  onAction,
}: SkyGardenAirshipMarketTabProps) {
  const [subTab, setSubTab] = useState<AirshipSubTab>(initialSubTab);

  const activeVisitor = useMemo(
    () => activeVisitorAt(garden.gardenSeed, nowSec),
    [garden.gardenSeed, nowSec],
  );
  const visitorRemainSec = Math.max(0, activeVisitor.endsAtSec - nowSec);
  const hotDealIds = useMemo(
    () => marketHotDealsAt(garden.gardenSeed, nowSec),
    [garden.gardenSeed, nowSec],
  );

  const sellableEntries = useMemo<SellableRow[]>(() => {
    const rows: SellableRow[] = [];
    for (const [id, qty] of Object.entries(garden.crops)) {
      const spec = PLANT_BY_ID[id];
      if (qty <= 0 || !spec) continue;
      const multBps = marketPriceMultBps(garden.gardenSeed, garden.marketEpoch, id);
      const hotDeal = isMarketHotDeal(garden.gardenSeed, garden.marketEpoch, id);
      rows.push({
        key: `crop:${id}`,
        itemId: id,
        kind: 'crop',
        nameVi: spec.nameVi,
        qty,
        unitPrice: Math.max(1, Math.floor((spec.baseSell * multBps) / 10000)),
        multPct: Math.round(multBps / 100),
        hotDeal,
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
      const hotDeal = isMarketHotDeal(garden.gardenSeed, garden.marketEpoch, plantId);
      const mutTier = (mut || 'golden') as MutationTier;
      const mutMult = mutationValueMultiplierBps(mutTier);
      const unitPrice = Math.max(
        1,
        Math.floor((Math.floor((spec.baseSell * mutMult) / 10000) * multBps) / 10000),
      );
      rows.push({
        key: `rare:${rk}`,
        itemId: rk,
        kind: 'rare_crop',
        nameVi: `${spec.nameVi} (${mutationLabelVi(mutTier)})`,
        qty,
        unitPrice,
        multPct: Math.round(multBps / 100),
        hotDeal,
        sprite: spec.sprite,
        mutation: mut,
      });
    }
    for (const [id, qty] of Object.entries(garden.products)) {
      const spec = PRODUCT_BY_ID[id];
      if (qty <= 0 || !spec) continue;
      const multBps = marketPriceMultBps(garden.gardenSeed, garden.marketEpoch, id);
      const hotDeal = isMarketHotDeal(garden.gardenSeed, garden.marketEpoch, id);
      rows.push({
        key: `prod:${id}`,
        itemId: id,
        kind: 'product',
        nameVi: spec.nameVi,
        qty,
        unitPrice: Math.max(1, Math.floor((spec.baseSell * multBps) / 10000)),
        multPct: Math.round(multBps / 100),
        hotDeal,
        sprite: spec.sprite,
      });
    }
    return rows.sort((a, b) => Number(b.hotDeal) - Number(a.hotDeal) || b.multPct - a.multPct);
  }, [
    garden.crops,
    garden.gardenSeed,
    garden.marketEpoch,
    garden.products,
    garden.rareCrops,
  ]);

  return (
    <div className="space-y-3 text-xs">
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          data-active={subTab === 'airship'}
          onClick={() => setSubTab('airship')}
          className="sg-dock-tab"
        >
          <SkyGardenSprite cell={PROP_SPRITES.airship} size={18} />
          <span>Khinh Khí Cầu</span>
        </button>
        <button
          type="button"
          data-active={subTab === 'market'}
          onClick={() => setSubTab('market')}
          className="sg-dock-tab"
        >
          <SkyGardenSprite cell={UI_ICON_SPRITES.icon_gold} size={17} />
          <span>Chợ Trời 180%</span>
        </button>
        <button
          type="button"
          data-active={subTab === 'visitor'}
          onClick={() => setSubTab('visitor')}
          className="sg-dock-tab"
        >
          <SkyGardenSprite cell={SPECIAL_ICON_SPRITES.icon_visitor_balloon} size={18} />
          <span>Thương Nhân Bay</span>
        </button>
      </div>

      {/* 1. AIRSHIP CARGO ORDERS */}
      {subTab === 'airship' ? (
        <div className="sg-card space-y-2.5 p-3">
          <div className="flex items-center gap-3">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[var(--sg-sheet-border)] bg-[var(--sg-sheet-elevated)]">
              <SkyGardenSprite cell={PROP_SPRITES.airship} size={50} alt="Khinh Khí Cầu" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-black">Khinh Khí Cầu Chuyến #{garden.airship.orderSeq}</p>
              <p className="sg-muted text-[10.5px]">
                Chất đủ 3 kiện để phóng tàu & nhận Rương Lớn:
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10.5px] font-black">
                <span className="sg-card-inner inline-flex items-center gap-1 px-2 py-0.5 text-emerald-600 dark:text-emerald-300">
                  <SkyGardenSprite cell={UI_ICON_SPRITES.icon_gold} size={14} />+
                  {garden.airship.grandRewardGold}
                </span>
                <span className="sg-card-inner inline-flex items-center gap-1 px-2 py-0.5 text-sky-600 dark:text-sky-300">
                  <SkyGardenSprite cell={UI_ICON_SPRITES.icon_stardust} size={14} />+
                  {garden.airship.grandRewardStarDust}
                </span>
                <span className="sg-card-inner inline-flex items-center gap-1 px-2 py-0.5 text-violet-600 dark:text-violet-300">
                  <SkyGardenSprite cell={UI_ICON_SPRITES.icon_sky_gem} size={14} />+
                  {garden.airship.grandRewardGems}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2">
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
                  className={`sg-card-inner flex items-center justify-between gap-2 p-2.5 ${
                    crate.fulfilled
                      ? 'border-emerald-500/50 opacity-75'
                      : ready
                        ? 'border-emerald-500 ring-1 ring-emerald-500/50'
                        : ''
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--sg-sheet-border)] bg-[var(--sg-sheet-card)]">
                      <SkyGardenSprite
                        cell={spec ? spec.sprite : UI_ICON_SPRITES.icon_crate}
                        size={38}
                        alt={itemName}
                      />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-black">
                        Kiện #{crate.crateIndex + 1}: {itemName} ({have}/{crate.quantity})
                      </p>
                      <div className="sg-muted mt-0.5 flex items-center gap-2 text-[10px] font-bold">
                        <span>+{crate.rewardGold}V</span>
                        <span>+{crate.rewardStarDust}B</span>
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
                    className="sg-btn-3d sg-btn-3d--sky min-h-[34px] shrink-0 px-3 py-1 text-[11px]"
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
      ) : null}

      {/* 2. DYNAMIC SKY MARKET WITH 180% HOT DEAL FLASH BADGES */}
      {subTab === 'market' ? (
        <div className="space-y-2.5">
          <div className="sg-card p-2.5">
            <p className="inline-flex items-center gap-1.5 font-black text-rose-600 dark:text-rose-300">
              <Flame className="h-4 w-4" aria-hidden="true" />
              Săn Hot Deal 180% Đợt Này (5 phút đổi giá)
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {hotDealIds.map((hid) => {
                const sp = PLANT_BY_ID[hid] ?? PRODUCT_BY_ID[hid];
                if (!sp) return null;
                return (
                  <span
                    key={hid}
                    className="sg-card-inner inline-flex items-center gap-1.5 border-rose-500/60 px-2 py-1 text-[10.5px] font-black"
                  >
                    <SkyGardenSprite cell={sp.sprite} size={22} />
                    <span>{sp.nameVi}</span>
                    <span className="rounded bg-rose-600 px-1.5 py-0.5 font-mono text-[9.5px] text-white">
                      180% HOT!
                    </span>
                  </span>
                );
              })}
            </div>
          </div>

          {sellableEntries.length === 0 ? (
            <div className="sg-card-inner p-4 text-center text-[11px]">
              Kho nông sản và đặc sản đang trống. Thu hoạch hoa chín hoặc chế
              biến ở Xưởng để bán giá Hot Deal 180%!
            </div>
          ) : (
            <div className="space-y-1.5">
              {sellableEntries.map((row) => {
                const hot = row.multPct >= 115;
                const low = row.multPct < 90;
                return (
                  <div
                    key={row.key}
                    className={`sg-card-inner flex items-center justify-between gap-2 p-2 ${
                      row.hotDeal ? 'border-rose-500 ring-1 ring-rose-500/50' : ''
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--sg-sheet-border)] bg-[var(--sg-sheet-card)]">
                        <SkyGardenSprite cell={row.sprite} size={38} alt={row.nameVi} />
                        <span className="absolute -right-1 -top-1 rounded-full bg-slate-900 px-1.5 py-0.5 font-mono text-[9px] font-black text-white">
                          x{row.qty}
                        </span>
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1">
                          <p className="truncate font-black">{row.nameVi}</p>
                          {row.hotDeal ? (
                            <span className="rounded-full bg-gradient-to-r from-rose-600 to-yellow-500 px-1.5 py-0.5 font-mono text-[9px] font-black text-white">
                              180% HOT DEAL
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          <span className="inline-flex items-center gap-0.5 text-[11px] font-black text-emerald-600 dark:text-emerald-300">
                            <SkyGardenSprite cell={UI_ICON_SPRITES.icon_gold} size={13} />
                            {row.unitPrice.toLocaleString('vi-VN')}V
                          </span>
                          <span
                            className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-mono text-[9.5px] font-black ${
                              row.hotDeal
                                ? 'bg-rose-500/20 text-rose-600 dark:text-rose-300'
                                : hot
                                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                                  : low
                                    ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                                    : 'bg-sky-500/15 text-sky-600 dark:text-sky-300'
                            }`}
                          >
                            {low ? (
                              <TrendingDown className="h-3 w-3" aria-hidden="true" />
                            ) : (
                              <TrendingUp className="h-3 w-3" aria-hidden="true" />
                            )}
                            {row.multPct}%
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
                      className="sg-btn-3d sg-btn-3d--emerald min-h-[34px] shrink-0 px-2.5 py-1 text-[10.5px]"
                    >
                      +{(row.unitPrice * row.qty).toLocaleString('vi-VN')}V
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {/* 3. VISITING SKY MERCHANT BALLOON DEALS */}
      {subTab === 'visitor' ? (
        <div className="sg-card space-y-2.5 p-3">
          <div className="flex items-center gap-3">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-yellow-400/60 bg-[var(--sg-sheet-elevated)]">
              <SkyGardenSprite
                cell={activeVisitor.visitor.sprite}
                size={50}
                alt={activeVisitor.visitor.nameVi}
              />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate font-black">{activeVisitor.visitor.nameVi}</p>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-600/20 px-2 py-0.5 font-mono text-[10px] font-black text-rose-600 dark:text-rose-300">
                  <Timer className="h-3 w-3" aria-hidden="true" />
                  {formatClock(visitorRemainSec)}
                </span>
              </div>
              <p className="sg-muted mt-0.5 text-[10.5px] leading-snug">
                {activeVisitor.visitor.greetingVi}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            {activeVisitor.visitor.offers.map((offer) => {
              const claimKey = `${activeVisitor.epoch}:${offer.offerIndex}`;
              const claimed = Boolean(garden.visitorClaims?.[claimKey]);
              const rewardSprite =
                offer.rewardKind === 'booster' && offer.rewardId
                  ? BOOSTER_BY_ID[offer.rewardId]?.sprite
                  : offer.rewardKind === 'pot' && offer.rewardId
                    ? POT_BY_ID[offer.rewardId]?.sprite
                    : offer.rewardKind === 'decor' && offer.rewardId
                      ? DECOR_BY_ID[offer.rewardId]?.sprite
                      : offer.rewardKind === 'gems'
                        ? UI_ICON_SPRITES.icon_sky_gem
                        : UI_ICON_SPRITES.icon_gold;
              const costSprite =
                offer.costKind === 'gems'
                  ? UI_ICON_SPRITES.icon_sky_gem
                  : offer.costKind === 'dust'
                    ? UI_ICON_SPRITES.icon_stardust
                    : UI_ICON_SPRITES.icon_gold;
              const canAfford =
                offer.costKind === 'gold'
                  ? garden.gold >= offer.costAmount
                  : offer.costKind === 'dust'
                    ? garden.starDust >= offer.costAmount
                    : garden.gems >= offer.costAmount;

              return (
                <div
                  key={offer.offerIndex}
                  className="sg-card-inner flex items-center justify-between gap-2 p-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--sg-sheet-border)] bg-[var(--sg-sheet-card)]">
                      {rewardSprite ? (
                        <SkyGardenSprite cell={rewardSprite} size={38} />
                      ) : null}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-black">{offer.labelVi}</p>
                      <p className="sg-muted mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold">
                        Giá đổi:
                        <SkyGardenSprite cell={costSprite} size={13} />
                        {offer.costAmount.toLocaleString('vi-VN')}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy || claimed || !canAfford}
                    onClick={() =>
                      onAction({ type: 'trade_visitor', offerIndex: offer.offerIndex })
                    }
                    className="sg-btn-3d sg-btn-3d--gold min-h-[34px] shrink-0 px-3 py-1 text-[11px]"
                  >
                    {claimed ? 'Đã đổi' : 'Đổi Ngay'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
