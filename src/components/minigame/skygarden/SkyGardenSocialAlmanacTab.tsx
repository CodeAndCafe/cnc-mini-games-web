'use client';

import { Heart, Shield, Trophy } from 'lucide-react';
import React from 'react';

import {
  ALMANAC_MILESTONES,
  PET_CATALOG,
  PLANT_BY_ID,
} from '@/lib/minigame/skygarden/catalog';
import {
  type GardenActionPayload,
  type NeighborSummary,
  type SkyGardenState,
  MAX_PET_STAGE,
  PROGRESS_MAX,
} from '@/lib/minigame/skygarden/types';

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
  return (
    <div className="space-y-3">
      {visitingNeighbor ? (
        <div className="space-y-2 rounded-xl border border-sky-500/45 bg-sky-500/10 p-3">
          <div className="flex items-center justify-between">
            <p className="font-black text-[var(--ink-primary)]">
              Đang thăm vườn {visitingNeighbor.ownerName} (Lv.{visitingNeighbor.level})
            </p>
            <button
              type="button"
              onClick={onLeaveNeighbor}
              className="rounded-lg bg-slate-800 px-2.5 py-1 font-bold text-white"
            >
              Về vườn tôi
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {visitingNeighbor.plots
              .filter((pl) => pl.plantId)
              .slice(0, 8)
              .map((pl) => {
                const canSteal = pl.progress >= PROGRESS_MAX && !pl.stealLocked;
                const canWater = !pl.watered && pl.progress < PROGRESS_MAX;
                const canPest = pl.pest !== 'none';
                return (
                  <div
                    key={pl.plotIndex}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] p-2"
                  >
                    <p className="font-bold text-[var(--ink-primary)]">
                      #{pl.plotIndex + 1} {PLANT_BY_ID[pl.plantId ?? '']?.nameVi}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {canWater ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            onInteractNeighbor(visitingNeighbor.ownerId, 'water', pl.plotIndex)
                          }
                          className="rounded bg-sky-600 px-2 py-0.5 text-[10px] font-black text-white"
                        >
                          Tưới giúp
                        </button>
                      ) : null}
                      {canPest ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            onInteractNeighbor(visitingNeighbor.ownerId, 'clear_pest', pl.plotIndex)
                          }
                          className="rounded bg-rose-600 px-2 py-0.5 text-[10px] font-black text-white"
                        >
                          Bắt sâu
                        </button>
                      ) : null}
                      {canSteal ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            onInteractNeighbor(visitingNeighbor.ownerId, 'steal', pl.plotIndex)
                          }
                          className="rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-black text-white"
                        >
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
        <div className="space-y-1.5">
          <p className="font-black text-[var(--ink-primary)]">
            Hàng Xóm Trên Mây (Tưới giúp · Bắt sâu · Hái trộm)
          </p>
          {neighbors.map((nb) => (
            <div
              key={nb.targetId}
              className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 py-2"
            >
              <div>
                <p className="font-black text-[var(--ink-primary)]">
                  {nb.displayName} {nb.isNpc ? '(NPC)' : '(Online)'} · Lv.{nb.level}
                </p>
                <p className="text-[10px] text-[var(--ink-secondary)]">
                  Chín: {nb.ripePlots} · Sâu: {nb.pestPlots} · Khô: {nb.unwateredPlots}
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => onVisitNeighbor(nb.targetId)}
                className="rounded-xl bg-sky-600 px-3 py-1.5 font-black text-white"
              >
                Ghé thăm
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
        <p className="inline-flex items-center gap-1.5 font-black text-[var(--ink-primary)]">
          <Heart className="h-4 w-4 text-rose-500" aria-hidden="true" />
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
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2.5"
              >
                <div>
                  <p className="font-black text-[var(--ink-primary)]">
                    {pet.nameVi} {unlocked ? `(Cấp ${stage}/3)` : '(Chưa mở)'}
                  </p>
                  <p className="text-[10px] text-[var(--ink-secondary)]">{pet.roleVi}</p>
                </div>
                <div className="flex gap-1.5">
                  {!unlocked ? (
                    <button
                      type="button"
                      disabled={busy || garden.gold < pet.unlockCost}
                      onClick={() => onAction({ type: 'unlock_pet', petId: pet.id })}
                      className="rounded-lg bg-emerald-600 px-2.5 py-1 font-black text-white disabled:opacity-40"
                    >
                      Nhận ({pet.unlockCost}V)
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={busy || equipped}
                        onClick={() => onAction({ type: 'equip_pet', petId: pet.id })}
                        className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 font-bold text-emerald-700 dark:text-emerald-300 disabled:opacity-60"
                      >
                        {equipped ? 'Đang canh' : 'Chọn'}
                      </button>
                      {stage < MAX_PET_STAGE ? (
                        <button
                          type="button"
                          disabled={busy || garden.gold < evolveCost}
                          onClick={() => onAction({ type: 'evolve_pet', petId: pet.id })}
                          className="rounded-lg bg-violet-600 px-2.5 py-1 font-black text-white disabled:opacity-40"
                        >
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
  return (
    <div className="space-y-3">
      {canSubmitZenScore ? (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/12 p-3">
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
            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 font-black text-white disabled:opacity-50"
          >
            <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
            {submittingZenScore ? 'Đang gửi...' : 'Nộp BXH'}
          </button>
        </div>
      ) : null}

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
              <p className="text-[10px] text-[var(--ink-secondary)]">
                +{q.rewardGold}V · +{q.rewardStarDust}B · +{q.rewardGems} Ngọc
              </p>
            </div>
            <button
              type="button"
              disabled={busy || q.claimed || q.progress < q.target}
              onClick={() => onAction({ type: 'claim_quest', questId: q.id })}
              className="rounded-lg bg-emerald-600 px-2.5 py-1 font-black text-white disabled:opacity-40"
            >
              {q.claimed ? 'Đã nhận' : 'Nhận'}
            </button>
          </div>
        ))}
      </div>

      <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-3">
        <p className="inline-flex items-center gap-1.5 font-black text-[var(--ink-primary)]">
          <Shield className="h-4 w-4 text-sky-500" aria-hidden="true" />
          Sổ Tay Bách Khoa ({Object.values(garden.discoveredPlants).filter(Boolean).length}/24 cây ·{' '}
          {Object.values(garden.discoveredProducts).filter(Boolean).length}/18 đặc sản)
        </p>
        {ALMANAC_MILESTONES.map((ms) => {
          const claimed = Boolean(garden.claimedAlmanacMilestones[ms.id]);
          const cur =
            ms.kind === 'plants'
              ? Object.values(garden.discoveredPlants).filter(Boolean).length
              : ms.kind === 'hybrids'
                ? discoveredHybridCount
                : ms.kind === 'products'
                  ? Object.values(garden.discoveredProducts).filter(Boolean).length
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
                <p className="text-[10px] text-[var(--ink-secondary)]">
                  +{ms.rewardGold}V · +{ms.rewardStarDust}B · +{ms.rewardGems} Ngọc
                </p>
              </div>
              <button
                type="button"
                disabled={busy || claimed || cur < ms.target}
                onClick={() => onAction({ type: 'claim_almanac', milestoneId: ms.id })}
                className="rounded-lg bg-sky-600 px-2.5 py-1 font-black text-white disabled:opacity-40"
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
