'use client';

import { Star, Trophy } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import {
  ACHIEVEMENT_CATALOG,
  CAMPAIGN_PROP_SPRITES,
  mutationLabelVi,
  NPC_BY_ID,
  NPC_NEIGHBORS,
  PET_BY_ID,
  PET_CATALOG,
  PLANT_BY_ID,
  PLANT_CATALOG,
  PRODUCT_CATALOG,
  TOOL_SPRITES,
  UI_ICON_SPRITES,
} from '@/lib/minigame/skygarden/catalog';
import { achievementProgress } from '@/lib/minigame/skygarden/engine';
import {
  type AchievementCategory,
  type GardenActionPayload,
  type MutationTier,
  type NeighborSummary,
  type SkyGardenState,
  MAX_PET_STAGE,
  PROGRESS_MAX,
} from '@/lib/minigame/skygarden/types';

import { SkyGardenSprite } from '@/components/minigame/skygarden/SkyGardenSprite';

export type CommunitySubTab = 'pets' | 'neighbors' | 'achievements' | 'almanac';

export interface SkyGardenCommunitySheetProps {
  garden: SkyGardenState;
  neighbors: NeighborSummary[];
  visitingNeighbor: SkyGardenState | null;
  busy: boolean;
  canSubmitZenScore: boolean;
  submittingZenScore: boolean;
  initialSubTab?: CommunitySubTab;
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

const ACH_CATS: ReadonlyArray<{ id: AchievementCategory; label: string }> = [
  { id: 'collection', label: 'Bộ Sưu Tập' },
  { id: 'farm', label: 'Nông Trại' },
  { id: 'campaign', label: 'Hành Trình' },
  { id: 'social', label: 'Cộng Đồng' },
];

const MUTATIONS_LIST: readonly MutationTier[] = [
  'golden',
  'crystal',
  'nebula',
  'prism',
];

export function SkyGardenCommunitySheet({
  garden,
  neighbors,
  visitingNeighbor,
  busy,
  canSubmitZenScore,
  submittingZenScore,
  initialSubTab = 'pets',
  onAction,
  onVisitNeighbor,
  onLeaveNeighbor,
  onInteractNeighbor,
  onSubmitZenScore,
}: SkyGardenCommunitySheetProps) {
  const [subTab, setSubTab] = useState<CommunitySubTab>(
    visitingNeighbor ? 'neighbors' : initialSubTab,
  );
  const [achCat, setAchCat] = useState<AchievementCategory>('collection');

  const discoveredPlantsCount = Object.values(garden.discoveredPlants).filter(
    Boolean,
  ).length;
  const discoveredProductsCount = Object.values(
    garden.discoveredProducts,
  ).filter(Boolean).length;
  const discoveredMutCount = MUTATIONS_LIST.filter(
    (m) => garden.discoveredMutations[m],
  ).length;

  const filteredAchievements = useMemo(
    () => ACHIEVEMENT_CATALOG.filter((a) => a.category === achCat),
    [achCat],
  );

  const visitingNpc = visitingNeighbor
    ? NPC_BY_ID[visitingNeighbor.ownerId]
    : undefined;

  return (
    <div className="space-y-3 text-xs">
      {/* Save to Leaderboard Ribbon */}
      {canSubmitZenScore ? (
        <div className="sg-card flex items-center justify-between gap-2 p-2.5">
          <div className="min-w-0">
            <p className="truncate font-black">
              Thịnh Vượng: {garden.prosperityScore.toLocaleString('vi-VN')} TV
            </p>
            <p className="sg-muted text-[10px] font-bold">
              Lưu thành tích Vườn Mây lên Bảng Vàng ELO
            </p>
          </div>
          <button
            type="button"
            disabled={submittingZenScore}
            onClick={onSubmitZenScore}
            className="sg-btn-3d sg-btn-3d--emerald min-h-[34px] shrink-0 px-3 py-1 text-[11px]"
          >
            <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{submittingZenScore ? 'Đang lưu...' : 'Nộp BXH'}</span>
          </button>
        </div>
      ) : null}

      {/* Sub-Tabs inside Cong Dong */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          data-active={subTab === 'pets'}
          onClick={() => setSubTab('pets')}
          className="sg-dock-tab"
        >
          <SkyGardenSprite cell={PET_BY_ID.cloud_puppy.sprite} size={18} />
          <span>8 Linh Thú</span>
        </button>
        <button
          type="button"
          data-active={subTab === 'neighbors'}
          onClick={() => setSubTab('neighbors')}
          className="sg-dock-tab"
        >
          <SkyGardenSprite cell={NPC_NEIGHBORS[0].sprite} size={18} />
          <span>Hàng Xóm</span>
        </button>
        <button
          type="button"
          data-active={subTab === 'achievements'}
          onClick={() => setSubTab('achievements')}
          className="sg-dock-tab"
        >
          <SkyGardenSprite cell={CAMPAIGN_PROP_SPRITES.mastery_crown} size={17} />
          <span>24 Thành Tựu</span>
        </button>
        <button
          type="button"
          data-active={subTab === 'almanac'}
          onClick={() => setSubTab('almanac')}
          className="sg-dock-tab"
        >
          <SkyGardenSprite cell={UI_ICON_SPRITES.icon_almanac} size={17} />
          <span>Sổ Tay</span>
        </button>
      </div>

      {/* 1. 8 ANIMATED GUARDIAN PETS */}
      {subTab === 'pets' ? (
        <div className="space-y-2">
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
                className={`sg-card-inner flex flex-wrap items-center justify-between gap-2 p-2.5 ${
                  equipped ? 'border-emerald-500 ring-1 ring-emerald-500/50' : ''
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[var(--sg-sheet-border)] bg-[var(--sg-sheet-card)]">
                    <SkyGardenSprite
                      cell={pet.sprite}
                      size={50}
                      alt={pet.nameVi}
                      dimmed={!unlocked}
                    />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate font-black">{pet.nameVi}</p>
                      {unlocked ? (
                        <span className="inline-flex items-center gap-0.5">
                          {[1, 2, 3].map((st) => (
                            <Star
                              key={st}
                              className={`h-3 w-3 ${
                                st <= stage
                                  ? 'fill-yellow-400 text-yellow-500'
                                  : 'opacity-30'
                              }`}
                              aria-hidden="true"
                            />
                          ))}
                        </span>
                      ) : null}
                    </div>
                    <p className="sg-muted mt-0.5 text-[10px] leading-snug">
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
                      className="sg-btn-3d sg-btn-3d--emerald min-h-[32px] px-3 py-1 text-[10.5px]"
                    >
                      Nhận ({pet.unlockCost.toLocaleString('vi-VN')}V)
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={busy || equipped}
                        onClick={() => onAction({ type: 'equip_pet', petId: pet.id })}
                        className="sg-btn-3d sg-btn-3d--parchment min-h-[32px] px-2.5 py-1 text-[10.5px]"
                      >
                        {equipped ? 'Đang canh' : 'Chọn'}
                      </button>
                      {stage < MAX_PET_STAGE ? (
                        <button
                          type="button"
                          disabled={busy || garden.gold < evolveCost}
                          onClick={() => onAction({ type: 'evolve_pet', petId: pet.id })}
                          className="sg-btn-3d sg-btn-3d--violet min-h-[32px] px-2.5 py-1 text-[10.5px]"
                        >
                          Tiến hóa ({evolveCost.toLocaleString('vi-VN')}V)
                        </button>
                      ) : null}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* 2. NEIGHBORS */}
      {subTab === 'neighbors' ? (
        visitingNeighbor ? (
          <div className="sg-card space-y-2.5 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--sg-sheet-border)] bg-[var(--sg-sheet-elevated)]">
                  <SkyGardenSprite
                    cell={visitingNpc?.sprite ?? NPC_NEIGHBORS[0].sprite}
                    size={42}
                    alt={visitingNeighbor.ownerName}
                  />
                </span>
                <div>
                  <p className="font-black">Đang thăm {visitingNeighbor.ownerName}</p>
                  <p className="sg-muted text-[10px] font-bold">
                    Lv.{visitingNeighbor.level} · Tưới giúp / Bắt sâu / Hái trộm
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onLeaveNeighbor}
                className="sg-btn-3d sg-btn-3d--rose min-h-[32px] px-3 py-1 text-[10.5px]"
              >
                Về vườn tôi
              </button>
            </div>

            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {visitingNeighbor.plots
                .filter(
                  (pl) =>
                    pl.plantId &&
                    (pl.pest !== 'none' ||
                      (pl.progress >= PROGRESS_MAX ? !pl.stealLocked : !pl.watered)),
                )
                .map((pl) => {
                  const pSpec = pl.plantId ? PLANT_BY_ID[pl.plantId] : undefined;
                  const canSteal = pl.progress >= PROGRESS_MAX && !pl.stealLocked;
                  const canWater = !pl.watered && pl.progress < PROGRESS_MAX;
                  const canPest = pl.pest !== 'none';
                  return (
                    <div key={pl.plotIndex} className="sg-card-inner p-2">
                      <div className="flex items-center gap-1.5">
                        {pSpec ? (
                          <SkyGardenSprite cell={pSpec.sprite} size={30} alt={pSpec.nameVi} />
                        ) : null}
                        <p className="truncate font-black">
                          #{pl.plotIndex + 1} {pSpec?.nameVi}
                        </p>
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {canWater ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              onInteractNeighbor(visitingNeighbor.ownerId, 'water', pl.plotIndex)
                            }
                            className="sg-btn-3d sg-btn-3d--sky min-h-[26px] px-2 py-0.5 text-[10px]"
                          >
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
                            className="sg-btn-3d sg-btn-3d--rose min-h-[26px] px-2 py-0.5 text-[10px]"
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
                            className="sg-btn-3d sg-btn-3d--emerald min-h-[26px] px-2 py-0.5 text-[10px]"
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
          <div className="space-y-2">
            {neighbors.map((nb, idx) => {
              const npc = NPC_BY_ID[nb.targetId];
              const portrait =
                npc?.sprite ?? NPC_NEIGHBORS[idx % NPC_NEIGHBORS.length].sprite;
              return (
                <div
                  key={nb.targetId}
                  className="sg-card-inner flex items-center justify-between gap-2 p-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--sg-sheet-border)] bg-[var(--sg-sheet-card)]">
                      <SkyGardenSprite cell={portrait} size={46} alt={nb.displayName} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-black">
                        {nb.displayName}{' '}
                        <span className="sg-muted text-[10px]">
                          ({nb.isNpc ? 'NPC' : 'Online'} · Lv.{nb.level})
                        </span>
                      </p>
                      <div className="sg-muted mt-0.5 flex flex-wrap items-center gap-2 text-[10px] font-bold">
                        <span className="inline-flex items-center gap-0.5">
                          <SkyGardenSprite cell={TOOL_SPRITES.tool_harvest} size={13} />
                          Chín: {nb.ripePlots}
                        </span>
                        <span className="inline-flex items-center gap-0.5">
                          <SkyGardenSprite cell={TOOL_SPRITES.tool_pest_net} size={13} />
                          Sâu: {nb.pestPlots}
                        </span>
                        <span className="inline-flex items-center gap-0.5">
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
                    className="sg-btn-3d sg-btn-3d--sky min-h-[34px] shrink-0 px-3 py-1 text-[11px]"
                  >
                    Ghé thăm
                  </button>
                </div>
              );
            })}
          </div>
        )
      ) : null}

      {/* 3. 24 ACHIEVEMENTS ACROSS 4 CATEGORIES */}
      {subTab === 'achievements' ? (
        <div className="space-y-2.5">
          <div className="flex flex-wrap gap-1.5">
            {ACH_CATS.map((c) => (
              <button
                key={c.id}
                type="button"
                data-active={achCat === c.id}
                onClick={() => setAchCat(c.id)}
                className="sg-dock-tab"
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            {filteredAchievements.map((ach) => {
              const claimed = Boolean(
                garden.achievementsClaimed?.[ach.id] ||
                  garden.claimedAlmanacMilestones[ach.id],
              );
              const cur = achievementProgress(garden, ach);
              const pct = Math.min(100, Math.round((cur * 100) / Math.max(1, ach.target)));
              const ready = !claimed && cur >= ach.target;
              return (
                <div
                  key={ach.id}
                  className={`sg-card-inner flex items-center justify-between gap-2 p-2.5 ${
                    ready ? 'border-yellow-400 ring-1 ring-yellow-400/50' : ''
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-black">
                      {ach.labelVi} ({Math.min(cur, ach.target)}/{ach.target})
                    </p>
                    <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-900/20">
                      <div
                        className="h-full rounded-full bg-sky-500 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="sg-muted mt-1 text-[10px] font-bold">
                      +{ach.rewardGold.toLocaleString('vi-VN')}V · +{ach.rewardStarDust}B · +
                      {ach.rewardGems}N · +{ach.rewardXp} XP
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy || !ready}
                    onClick={() =>
                      onAction({ type: 'claim_achievement', achievementId: ach.id })
                    }
                    className="sg-btn-3d sg-btn-3d--sky min-h-[32px] shrink-0 px-3 py-1 text-[10.5px]"
                  >
                    {claimed ? 'Đã nhận' : 'Nhận'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* 4. VISUAL STICKER ALMANAC (36 PLANTS + 24 PRODUCTS + 4 MUTATIONS) */}
      {subTab === 'almanac' ? (
        <div className="space-y-3">
          <div className="sg-card p-2.5">
            <p className="font-black">
              4 Cấp Đột Biến Quý ({discoveredMutCount}/4)
            </p>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
              {MUTATIONS_LIST.map((m) => {
                const found = Boolean(garden.discoveredMutations[m]);
                return (
                  <div
                    key={m}
                    className={`sg-card-inner px-2 py-1.5 text-[10.5px] font-black ${
                      found ? 'border-emerald-500/60' : 'opacity-55'
                    }`}
                  >
                    {found ? '✦ ' : '🔒 '}
                    {mutationLabelVi(m)}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="font-black">
              Bộ Sưu Tập 36 Loài Hoa ({discoveredPlantsCount}/{PLANT_CATALOG.length})
            </p>
            <div className="grid grid-cols-6 gap-1.5">
              {PLANT_CATALOG.map((p) => {
                const found = Boolean(garden.discoveredPlants[p.id]);
                return (
                  <div
                    key={p.id}
                    title={found ? p.nameVi : `${p.nameVi} (Chưa khám phá)`}
                    className={`sg-card-inner relative flex flex-col items-center p-1 ${
                      found ? 'border-emerald-500/50' : ''
                    }`}
                  >
                    <SkyGardenSprite
                      cell={p.sprite}
                      size={32}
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
          </div>

          <div className="space-y-1.5">
            <p className="font-black">
              Bộ Sưu Tập 24 Đặc Sản ({discoveredProductsCount}/{PRODUCT_CATALOG.length})
            </p>
            <div className="grid grid-cols-6 gap-1.5">
              {PRODUCT_CATALOG.map((pr) => {
                const found = Boolean(garden.discoveredProducts[pr.id]);
                return (
                  <div
                    key={pr.id}
                    title={found ? pr.nameVi : `${pr.nameVi} (Chưa chế biến)`}
                    className={`sg-card-inner relative flex flex-col items-center p-1 ${
                      found ? 'border-sky-500/50' : ''
                    }`}
                  >
                    <SkyGardenSprite
                      cell={pr.sprite}
                      size={32}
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
        </div>
      ) : null}
    </div>
  );
}
