'use client';

import { Star, Trophy } from 'lucide-react';
import React from 'react';

import {
  ALMANAC_MILESTONES,
  NPC_BY_ID,
  NPC_NEIGHBORS,
  PET_CATALOG,
  PLANT_BY_ID,
  PLANT_CATALOG,
  PRODUCT_CATALOG,
  TOOL_SPRITES,
  UI_ICON_SPRITES,
} from '@/lib/minigame/skygarden/catalog';
import {
  type GardenActionPayload,
  type NeighborSummary,
  type SkyGardenState,
  MAX_PET_STAGE,
  PROGRESS_MAX,
} from '@/lib/minigame/skygarden/types';

import { SkyGardenSprite } from '@/components/minigame/skygarden/SkyGardenSprite';

export interface SkyGardenSocialTabProps {
  garden: SkyGardenState;
  neighbors: NeighborSummary[];
  visitingNeighbor: SkyGardenState | null;
  busy: boolean;
  onAction: (payload: GardenActionPayload) => void;
  onVisitNeighbor: (targetId: string) => void;
  onLeaveNeighbor: () => void;
  onInteractNeighbor: (
    targetId: string,
    action: 'water' | 'clear_pest' | 'steal',
    plotIndex: number,
  ) => void;
}

export function SkyGardenSocialTab({
  garden,
  neighbors,
  visitingNeighbor,
  busy,
  onAction,
  onVisitNeighbor,
  onLeaveNeighbor,
  onInteractNeighbor,
}: SkyGardenSocialTabProps) {
  const visitingNpc = visitingNeighbor
    ? NPC_BY_ID[visitingNeighbor.ownerId]
    : undefined;

  return (
    <div className="space-y-3">
      {visitingNeighbor ? (
        <div className="space-y-2.5 rounded-2xl border border-sky-500/45 bg-sky-500/10 p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-sky-400/50 bg-[var(--surface-card)] shadow-sm">
                <SkyGardenSprite
                  cell={visitingNpc?.sprite ?? NPC_NEIGHBORS[0].sprite}
                  size={46}
                  alt={visitingNeighbor.ownerName}
                />
              </span>
              <div>
                <p className="font-black text-[var(--ink-primary)]">
                  Đang thăm {visitingNeighbor.ownerName}
                </p>
                <p className="text-[10px] font-bold text-sky-700 dark:text-sky-300">
                  Lv.{visitingNeighbor.level} · Chọn cây để Tưới / Bắt sâu / Hái trộm
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onLeaveNeighbor}
              className="shrink-0 rounded-xl bg-slate-800 px-3 py-1.5 font-bold text-white hover:bg-slate-700"
            >
              Về vườn tôi
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {visitingNeighbor.plots
              .filter((pl) => pl.plantId)
              .slice(0, 8)
              .map((pl) => {
                const pSpec = pl.plantId ? PLANT_BY_ID[pl.plantId] : undefined;
                const canSteal = pl.progress >= PROGRESS_MAX && !pl.stealLocked;
                const canWater = !pl.watered && pl.progress < PROGRESS_MAX;
                const canPest = pl.pest !== 'none';
                return (
                  <div
                    key={pl.plotIndex}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-2"
                  >
                    <div className="flex items-center gap-2">
                      {pSpec ? (
                        <SkyGardenSprite
                          cell={pSpec.sprite}
                          size={34}
                          alt={pSpec.nameVi}
                        />
                      ) : null}
                      <p className="truncate font-black text-[var(--ink-primary)]">
                        #{pl.plotIndex + 1} {pSpec?.nameVi}
                      </p>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {canWater ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            onInteractNeighbor(
                              visitingNeighbor.ownerId,
                              'water',
                              pl.plotIndex,
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2 py-1 text-[10px] font-black text-white"
                        >
                          <SkyGardenSprite cell={TOOL_SPRITES.tool_water} size={14} />
                          Tưới giúp
                        </button>
                      ) : null}
                      {canPest ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            onInteractNeighbor(
                              visitingNeighbor.ownerId,
                              'clear_pest',
                              pl.plotIndex,
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2 py-1 text-[10px] font-black text-white"
                        >
                          <SkyGardenSprite
                            cell={TOOL_SPRITES.tool_pest_net}
                            size={14}
                          />
                          Bắt sâu
                        </button>
                      ) : null}
                      {canSteal ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            onInteractNeighbor(
                              visitingNeighbor.ownerId,
                              'steal',
                              pl.plotIndex,
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-[10px] font-black text-white"
                        >
                          <SkyGardenSprite
                            cell={TOOL_SPRITES.tool_harvest}
                            size={14}
                          />
                          Hái trộm
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="font-black text-[var(--ink-primary)]">
            Hàng Xóm Trên Mây (Tưới giúp · Bắt sâu · Hái trộm)
          </p>
          <div className="grid grid-cols-1 gap-2">
            {neighbors.map((nb, idx) => {
              const npc = NPC_BY_ID[nb.targetId];
              const portrait =
                npc?.sprite ?? NPC_NEIGHBORS[idx % NPC_NEIGHBORS.length].sprite;
              return (
                <div
                  key={nb.targetId}
                  className="flex items-center justify-between gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-sky-500/35 bg-[var(--surface-card)] shadow-sm">
                      <SkyGardenSprite
                        cell={portrait}
                        size={52}
                        alt={nb.displayName}
                      />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-black text-[var(--ink-primary)]">
                        {nb.displayName}{' '}
                        <span className="text-[10px] font-bold text-sky-600 dark:text-sky-300">
                          {nb.isNpc ? 'NPC' : 'Online'} · Lv.{nb.level}
                        </span>
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] font-bold text-[var(--ink-secondary)]">
                        <span className="inline-flex items-center gap-0.5 text-emerald-700 dark:text-emerald-300">
                          <SkyGardenSprite cell={TOOL_SPRITES.tool_harvest} size={13} />
                          Chín: {nb.ripePlots}
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-rose-700 dark:text-rose-300">
                          <SkyGardenSprite cell={TOOL_SPRITES.tool_pest_net} size={13} />
                          Sâu: {nb.pestPlots}
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-sky-700 dark:text-sky-300">
                          <SkyGardenSprite cell={TOOL_SPRITES.tool_water} size={13} />
                          Khô: {nb.unwateredPlots}
                        </span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onVisitNeighbor(nb.targetId)}
                    className="shrink-0 rounded-xl bg-sky-600 px-3 py-2 font-black text-white shadow-sm hover:bg-sky-500 disabled:opacity-40"
                  >
                    Ghé thăm
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4 Guardian Pets with 60px Sprites */}
      <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
        <p className="font-black text-[var(--ink-primary)]">
          4 Linh Thú Hộ Vườn (Tiến hóa Cấp 1 - 3)
        </p>
        <div className="grid grid-cols-1 gap-2">
          {PET_CATALOG.map((pet) => {
            const ps = garden.pets[pet.id];
            const unlocked = Boolean(ps?.unlocked);
            const stage = ps?.stage ?? 0;
            const equipped = garden.activePetId === pet.id;
            const evolveCost =
              stage >= 1 && stage < MAX_PET_STAGE ? pet.evolveCosts[stage - 1] : 0;

            return (
              <div
                key={pet.id}
                className={`flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border p-2.5 ${
                  equipped
                    ? 'border-emerald-500 bg-emerald-500/12'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]'
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-emerald-500/30 bg-[var(--surface-card)] shadow-sm">
                    <SkyGardenSprite
                      cell={pet.sprite}
                      size={58}
                      alt={pet.nameVi}
                      dimmed={!unlocked}
                    />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate font-black text-[var(--ink-primary)]">
                        {pet.nameVi}
                      </p>
                      {unlocked ? (
                        <span className="inline-flex items-center gap-0.5">
                          {[1, 2, 3].map((st) => (
                            <Star
                              key={st}
                              className={`h-3 w-3 ${
                                st <= stage
                                  ? 'fill-yellow-400 text-yellow-500'
                                  : 'text-slate-300 dark:text-slate-700'
                              }`}
                              aria-hidden="true"
                            />
                          ))}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-[10px] leading-snug text-[var(--ink-secondary)]">
                      {pet.roleVi}
                    </p>
                  </div>
                </div>

                <div className="flex gap-1.5">
                  {!unlocked ? (
                    <button
                      type="button"
                      disabled={busy || garden.gold < pet.unlockCost}
                      onClick={() => onAction({ type: 'unlock_pet', petId: pet.id })}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 font-black text-white disabled:opacity-40"
                    >
                      <SkyGardenSprite cell={UI_ICON_SPRITES.icon_gold} size={14} />
                      Nhận ({pet.unlockCost}V)
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={busy || equipped}
                        onClick={() => onAction({ type: 'equip_pet', petId: pet.id })}
                        className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 font-black text-emerald-700 dark:text-emerald-300 disabled:opacity-60"
                      >
                        {equipped ? 'Đang canh' : 'Chọn'}
                      </button>
                      {stage < MAX_PET_STAGE ? (
                        <button
                          type="button"
                          disabled={busy || garden.gold < evolveCost}
                          onClick={() => onAction({ type: 'evolve_pet', petId: pet.id })}
                          className="inline-flex items-center gap-1 rounded-xl bg-violet-600 px-3 py-1.5 font-black text-white disabled:opacity-40"
                        >
                          <SkyGardenSprite
                            cell={UI_ICON_SPRITES.icon_gold}
                            size={14}
                          />
                          Tiến hóa ({evolveCost}V)
                        </button>
                      ) : null}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export interface SkyGardenAlmanacTabProps {
  garden: SkyGardenState;
  discoveredHybridCount: number;
  busy: boolean;
  canSubmitZenScore: boolean;
  submittingZenScore: boolean;
  onAction: (payload: GardenActionPayload) => void;
  onSubmitZenScore: () => void;
}

export function SkyGardenAlmanacTab({
  garden,
  discoveredHybridCount,
  busy,
  canSubmitZenScore,
  submittingZenScore,
  onAction,
  onSubmitZenScore,
}: SkyGardenAlmanacTabProps) {
  const discoveredPlantsCount = Object.values(garden.discoveredPlants).filter(
    Boolean,
  ).length;
  const discoveredProductsCount = Object.values(garden.discoveredProducts).filter(
    Boolean,
  ).length;

  return (
    <div className="space-y-3">
      {canSubmitZenScore ? (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/12 p-3">
          <div>
            <p className="font-black text-[var(--ink-primary)]">
              Điểm Thịnh Vượng: {garden.prosperityScore.toLocaleString('vi-VN')}
            </p>
            <p className="text-[10px] text-[var(--ink-secondary)]">
              Lưu & xác thực thành tích Vườn Mây lên Bảng Vàng ELO!
            </p>
          </div>
          <button
            type="button"
            disabled={submittingZenScore}
            onClick={onSubmitZenScore}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 font-black text-white shadow-sm disabled:opacity-50"
          >
            <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
            {submittingZenScore ? 'Đang gửi...' : 'Nộp BXH'}
          </button>
        </div>
      ) : null}

      {/* Daily Quests with Painted Reward Icons */}
      <div className="space-y-1.5">
        <p className="font-black text-[var(--ink-primary)]">Nhiệm Vụ Ngày</p>
        {garden.dailyQuests.map((q) => (
          <div
            key={q.id}
            className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 py-2"
          >
            <div>
              <p className="font-bold text-[var(--ink-primary)]">
                {q.labelVi} ({q.progress}/{q.target})
              </p>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[10px] font-bold text-[var(--ink-secondary)]">
                <span className="inline-flex items-center gap-0.5">
                  <SkyGardenSprite cell={UI_ICON_SPRITES.icon_gold} size={13} />+
                  {q.rewardGold}
                </span>
                <span className="inline-flex items-center gap-0.5">
                  <SkyGardenSprite cell={UI_ICON_SPRITES.icon_stardust} size={13} />+
                  {q.rewardStarDust}
                </span>
                <span className="inline-flex items-center gap-0.5">
                  <SkyGardenSprite cell={UI_ICON_SPRITES.icon_sky_gem} size={13} />+
                  {q.rewardGems}
                </span>
              </div>
            </div>
            <button
              type="button"
              disabled={busy || q.claimed || q.progress < q.target}
              onClick={() => onAction({ type: 'claim_quest', questId: q.id })}
              className="rounded-lg bg-emerald-600 px-3 py-1.5 font-black text-white disabled:opacity-40"
            >
              {q.claimed ? 'Đã nhận' : 'Nhận'}
            </button>
          </div>
        ))}
      </div>

      {/* Visual Sticker Almanac Grid (24 Plants + 18 Products) */}
      <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
        <p className="inline-flex items-center gap-1.5 font-black text-[var(--ink-primary)]">
          <SkyGardenSprite cell={UI_ICON_SPRITES.icon_almanac} size={22} />
          Bộ Sưu Tập 24 Loài Hoa ({discoveredPlantsCount}/24)
        </p>
        <div className="grid grid-cols-6 gap-1.5">
          {PLANT_CATALOG.map((p) => {
            const found = Boolean(garden.discoveredPlants[p.id]);
            return (
              <div
                key={p.id}
                title={found ? p.nameVi : `${p.nameVi} (Chưa khám phá)`}
                className={`relative flex flex-col items-center rounded-xl border p-1 ${
                  found
                    ? 'border-emerald-500/45 bg-emerald-500/10'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]'
                }`}
              >
                <SkyGardenSprite
                  cell={p.sprite}
                  size={34}
                  alt={found ? p.nameVi : 'Chưa mở khóa'}
                  silhouette={!found}
                />
                {!found ? (
                  <span className="absolute inset-0 flex items-center justify-center font-black text-white drop-shadow">
                    ?
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>

        <p className="pt-1 font-black text-[var(--ink-primary)]">
          Bộ Sưu Tập 18 Đặc Sản ({discoveredProductsCount}/18)
        </p>
        <div className="grid grid-cols-6 gap-1.5">
          {PRODUCT_CATALOG.map((pr) => {
            const found = Boolean(garden.discoveredProducts[pr.id]);
            return (
              <div
                key={pr.id}
                title={found ? pr.nameVi : `${pr.nameVi} (Chưa chế biến)`}
                className={`relative flex flex-col items-center rounded-xl border p-1 ${
                  found
                    ? 'border-sky-500/45 bg-sky-500/10'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]'
                }`}
              >
                <SkyGardenSprite
                  cell={pr.sprite}
                  size={34}
                  alt={found ? pr.nameVi : 'Chưa mở khóa'}
                  silhouette={!found}
                />
                {!found ? (
                  <span className="absolute inset-0 flex items-center justify-center font-black text-white drop-shadow">
                    ?
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      {/* Almanac Milestones with Painted Reward Icons */}
      <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-3">
        <p className="font-black text-[var(--ink-primary)]">
          Mốc Thưởng Sổ Tay Bách Khoa
        </p>
        {ALMANAC_MILESTONES.map((ms) => {
          const claimed = Boolean(garden.claimedAlmanacMilestones[ms.id]);
          const cur =
            ms.kind === 'plants'
              ? discoveredPlantsCount
              : ms.kind === 'hybrids'
                ? discoveredHybridCount
                : ms.kind === 'products'
                  ? discoveredProductsCount
                  : Object.values(garden.discoveredMutations).filter(Boolean).length;
          return (
            <div
              key={ms.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 py-2"
            >
              <div>
                <p className="font-bold text-[var(--ink-primary)]">
                  {ms.labelVi} ({Math.min(cur, ms.target)}/{ms.target})
                </p>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[10px] font-bold text-[var(--ink-secondary)]">
                  <span className="inline-flex items-center gap-0.5">
                    <SkyGardenSprite cell={UI_ICON_SPRITES.icon_gold} size={13} />+
                    {ms.rewardGold}
                  </span>
                  <span className="inline-flex items-center gap-0.5">
                    <SkyGardenSprite cell={UI_ICON_SPRITES.icon_stardust} size={13} />+
                    {ms.rewardStarDust}
                  </span>
                  <span className="inline-flex items-center gap-0.5">
                    <SkyGardenSprite cell={UI_ICON_SPRITES.icon_sky_gem} size={13} />+
                    {ms.rewardGems}
                  </span>
                </div>
              </div>
              <button
                type="button"
                disabled={busy || claimed || cur < ms.target}
                onClick={() => onAction({ type: 'claim_almanac', milestoneId: ms.id })}
                className="rounded-lg bg-sky-600 px-3 py-1.5 font-black text-white disabled:opacity-40"
              >
                {claimed ? 'Đã nhận' : 'Nhận'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
