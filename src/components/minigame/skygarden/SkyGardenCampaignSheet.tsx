'use client';

import { CheckCircle2, Flame, Lock, Play, Sparkles, Trophy } from 'lucide-react';
import React, { useMemo, useState } from 'react';

import {
  BOOSTER_BY_ID,
  CAMPAIGN_PROP_SPRITES,
  CAMPAIGN_STAGES,
  CHAPTER_CHESTS,
  DAILY_CHESTS,
  DECOR_BY_ID,
  GARDEN_PASS_TIERS,
  getMasteryRank,
  MASTERY_RANKS,
  POT_BY_ID,
  SPECIAL_ICON_SPRITES,
  STREAK_DAYS,
  UI_ICON_SPRITES,
} from '@/lib/minigame/skygarden/catalog';
import {
  countCompletedDailyQuests,
  floorDiv,
  totalCampaignStars,
} from '@/lib/minigame/skygarden/engine';
import type {
  GardenActionPayload,
  SkyGardenState,
} from '@/lib/minigame/skygarden/types';

import { SkyGardenSprite } from '@/components/minigame/skygarden/SkyGardenSprite';

export type CampaignSubTab = 'map' | 'daily' | 'streak' | 'pass';

export interface SkyGardenCampaignSheetProps {
  garden: SkyGardenState;
  nowSec: number;
  busy: boolean;
  canPlayCampaign: boolean;
  initialSubTab?: CampaignSubTab;
  onAction: (payload: GardenActionPayload) => void;
  onStartCampaignStage: (stageId: string) => void;
}

const CHAPTER_TITLES: readonly string[] = [
  'Chương 1: Khởi Nguyên Tầng Nắng',
  'Chương 2: Xưởng Ép & Sương Pha Lê',
  'Chương 3: Bí Mật Lai Tạo & Bão Lửa',
  'Chương 4: Vườn Anh Đào Phép Thuật',
  'Chương 5: Thánh Địa Sấm & Cực Quang',
  'Chương 6: Vương Quốc Ngân Hà Tối Thượng',
];

export function SkyGardenCampaignSheet({
  garden,
  nowSec,
  busy,
  canPlayCampaign,
  initialSubTab = 'map',
  onAction,
  onStartCampaignStage,
}: SkyGardenCampaignSheetProps) {
  const [subTab, setSubTab] = useState<CampaignSubTab>(initialSubTab);

  const starsMap = garden.campaign?.starsByStage ?? {};
  const claimedChests = garden.campaign?.claimedChapterChests ?? {};
  const totalStars = totalCampaignStars(garden);
  const completedDaily = countCompletedDailyQuests(garden);
  const dailyChestsClaimed = garden.dailyChestsClaimed ?? {};
  const todayKey = floorDiv(nowSec, 86400);
  const streak = garden.streak ?? { day: 0, lastClaimDayKey: 0 };
  const canClaimStreakToday = streak.lastClaimDayKey !== todayKey;
  const passPoints = garden.gardenPass?.points ?? 0;
  const passClaimed = garden.gardenPass?.claimedTiers ?? {};
  const masteryRank = getMasteryRank(passPoints);

  const nextMastery = useMemo(
    () => MASTERY_RANKS.find((r) => r.minPoints > passPoints) ?? null,
    [passPoints],
  );

  const stagesByChapter = useMemo(() => {
    const out: Record<number, (typeof CAMPAIGN_STAGES)[number][]> = {};
    for (const st of CAMPAIGN_STAGES) {
      if (!out[st.chapter]) out[st.chapter] = [];
      out[st.chapter].push(st);
    }
    return out;
  }, []);

  return (
    <div className="space-y-3 text-xs">
      {/* Sub-Tabs inside Hanh Trinh */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            {
              id: 'map',
              label: `18 Màn (${totalStars}/54★)`,
              sprite: CAMPAIGN_PROP_SPRITES.campaign_flag,
            },
            {
              id: 'daily',
              label: `Nhiệm Vụ (${completedDaily}/6)`,
              sprite: CAMPAIGN_PROP_SPRITES.sky_treasure_chest,
            },
            {
              id: 'streak',
              label: `Điểm Danh (${streak.day}/7)`,
              sprite: CAMPAIGN_PROP_SPRITES.star_lit,
            },
            {
              id: 'pass',
              label: 'Vé Vườn 30',
              sprite: CAMPAIGN_PROP_SPRITES.mastery_crown,
            },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            data-active={subTab === t.id}
            onClick={() => setSubTab(t.id)}
            className="sg-dock-tab"
          >
            <SkyGardenSprite cell={t.sprite} size={17} />
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* 1. ILLUSTRATED 6-CHAPTER / 18-STAGE CLOUD EXPEDITION MAP */}
      {subTab === 'map' ? (
        <div className="space-y-3">
          {/* Chapter Star Milestone Chests Bar */}
          <div className="sg-card p-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="inline-flex items-center gap-1.5 font-black">
                <SkyGardenSprite cell={CAMPAIGN_PROP_SPRITES.star_lit} size={18} />
                Hành Trình Mây: {totalStars}/54 Sao
              </p>
              <span className="sg-muted text-[10px] font-bold">
                Mở Rương Chương nhận Ngọc & Bùa
              </span>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
              {CHAPTER_CHESTS.map((ch) => {
                const claimed = Boolean(claimedChests[ch.id]);
                const ready = !claimed && totalStars >= ch.starsRequired;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    disabled={busy || !ready}
                    onClick={() =>
                      onAction({ type: 'claim_chapter_chest', chapterId: ch.id })
                    }
                    title={`${ch.titleVi}: +${ch.rewardGold}V, +${ch.rewardStarDust}B, +${ch.rewardGems}N`}
                    className={`flex flex-col items-center rounded-xl border p-1.5 transition ${
                      claimed
                        ? 'border-emerald-500/40 bg-emerald-500/10 opacity-65'
                        : ready
                          ? 'border-yellow-400 bg-yellow-400/20 shadow-sm'
                          : 'border-[var(--sg-sheet-border)] bg-[var(--sg-sheet-elevated)] opacity-80'
                    }`}
                  >
                    <SkyGardenSprite
                      cell={CAMPAIGN_PROP_SPRITES.sky_treasure_chest}
                      size={26}
                      dimmed={claimed}
                    />
                    <span className="mt-0.5 font-mono text-[10px] font-black">
                      {ch.starsRequired}★
                    </span>
                    <span className="text-[9px] font-extrabold">
                      {claimed ? 'Đã mở' : ready ? 'Nhận!' : `Ch.${ch.chapter}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {!canPlayCampaign ? (
            <p className="sg-card-inner p-2.5 text-[11px] font-bold">
              Chế độ Hành Trình 18 Màn khả dụng trong chế độ Vườn Mây Bất Tận.
            </p>
          ) : null}

          {/* 6 Chapters */}
          {[1, 2, 3, 4, 5, 6].map((chapter) => {
            const list = stagesByChapter[chapter] ?? [];
            return (
              <div key={chapter} className="sg-card space-y-2 p-2.5">
                <p className="text-[11px] font-black uppercase tracking-wide">
                  {CHAPTER_TITLES[chapter - 1]}
                </p>
                <div className="space-y-2">
                  {list.map((st) => {
                    const earned = starsMap[st.id] ?? 0;
                    const prevStage =
                      st.index > 1 ? CAMPAIGN_STAGES[st.index - 2] : null;
                    const unlocked =
                      !prevStage || (starsMap[prevStage.id] ?? 0) >= 1;
                    return (
                      <div
                        key={st.id}
                        className={`sg-card-inner flex flex-col gap-2 p-2.5 ${
                          !unlocked ? 'opacity-65' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--sg-sheet-border)] bg-[var(--sg-sheet-card)]">
                              <SkyGardenSprite
                                cell={
                                  st.isBoss
                                    ? SPECIAL_ICON_SPRITES.icon_boss_crow
                                    : CAMPAIGN_PROP_SPRITES.campaign_flag
                                }
                                size={36}
                                dimmed={!unlocked}
                              />
                            </span>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1">
                                <span className="rounded bg-sky-600 px-1.5 py-0.5 font-mono text-[9.5px] font-black text-white">
                                  {st.id}
                                </span>
                                {st.isBoss ? (
                                  <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[9px] font-black text-white">
                                    BOSS
                                  </span>
                                ) : null}
                                {st.isFestival ? (
                                  <span className="rounded bg-violet-600 px-1.5 py-0.5 text-[9px] font-black text-white">
                                    LỄ HỘI
                                  </span>
                                ) : null}
                                <p className="truncate font-black">{st.titleVi}</p>
                              </div>
                              <p className="sg-muted mt-0.5 text-[10px] font-bold">
                                {st.mechanicVi}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-0.5">
                            {[1, 2, 3].map((k) => (
                              <SkyGardenSprite
                                key={k}
                                cell={
                                  earned >= k
                                    ? CAMPAIGN_PROP_SPRITES.star_lit
                                    : CAMPAIGN_PROP_SPRITES.star_empty
                                }
                                size={18}
                              />
                            ))}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--sg-sheet-border)] pt-1.5 text-[10px]">
                          <div className="space-y-0.5">
                            <p className="font-bold">
                              1★ {st.star1LabelVi} · 2★ {st.star2LabelVi} · 3★{' '}
                              {st.star3LabelVi}
                            </p>
                            <p className="sg-muted font-bold">
                              Thưởng 3★: <span className="text-emerald-600 dark:text-emerald-300">{st.masteryRewardLabelVi}</span>
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={!unlocked || !canPlayCampaign || busy}
                            onClick={() => onStartCampaignStage(st.id)}
                            className={`sg-btn-3d min-h-[32px] px-3 py-1 text-[11px] ${
                              st.isBoss ? 'sg-btn-3d--rose' : 'sg-btn-3d--emerald'
                            }`}
                          >
                            {!unlocked ? (
                              <>
                                <Lock className="h-3 w-3" aria-hidden="true" />
                                <span>Khóa</span>
                              </>
                            ) : (
                              <>
                                <Play className="h-3 w-3" aria-hidden="true" />
                                <span>{earned > 0 ? 'Chơi Lại' : 'Chơi Màn'}</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* 2. DAILY QUESTS (6) + 3 DAILY MILESTONE CHESTS */}
      {subTab === 'daily' ? (
        <div className="space-y-2.5">
          <div className="sg-card p-2.5">
            <p className="font-black">
              Rương Nhiệm Vụ Ngày ({completedDaily}/6 hoàn thành)
            </p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {DAILY_CHESTS.map((ch) => {
                const claimed = Boolean(dailyChestsClaimed[ch.id]);
                const ready = !claimed && completedDaily >= ch.requiredCount;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    disabled={busy || !ready}
                    onClick={() =>
                      onAction({ type: 'claim_daily_chest', chestId: ch.id })
                    }
                    className={`sg-card-inner flex flex-col items-center p-2 text-center ${
                      ready ? 'border-yellow-400 ring-1 ring-yellow-400/60' : ''
                    } ${claimed ? 'opacity-60' : ''}`}
                  >
                    <SkyGardenSprite
                      cell={CAMPAIGN_PROP_SPRITES.sky_treasure_chest}
                      size={32}
                      dimmed={claimed}
                    />
                    <p className="mt-1 text-[10px] font-black">
                      {ch.requiredCount}/6 NV
                    </p>
                    <p className="sg-muted text-[9.5px] font-bold">
                      +{ch.rewardGold}V · +{ch.rewardGems}N
                    </p>
                    <span className="mt-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[9.5px] font-black text-white">
                      {claimed ? 'Đã mở' : ready ? 'Mở Rương!' : 'Chưa đủ'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            {garden.dailyQuests.map((q) => {
              const pct = Math.min(100, Math.round((q.progress * 100) / Math.max(1, q.target)));
              const ready = !q.claimed && q.progress >= q.target;
              return (
                <div
                  key={q.id}
                  className="sg-card-inner flex items-center justify-between gap-2 p-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-black">
                      {q.labelVi} ({q.progress}/{q.target})
                    </p>
                    <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-900/20">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="sg-muted mt-1 flex items-center gap-2 text-[10px] font-bold">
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
                    disabled={busy || !ready}
                    onClick={() => onAction({ type: 'claim_quest', questId: q.id })}
                    className="sg-btn-3d sg-btn-3d--emerald min-h-[34px] shrink-0 px-3 py-1 text-[11px]"
                  >
                    {q.claimed ? 'Đã nhận' : 'Nhận'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* 3. 7-DAY LOGIN STREAK CALENDAR */}
      {subTab === 'streak' ? (
        <div className="space-y-3">
          <div className="sg-card flex items-center justify-between gap-2 p-3">
            <div>
              <p className="inline-flex items-center gap-1.5 text-sm font-black">
                <Flame className="h-4 w-4 text-rose-500" aria-hidden="true" />
                Chuỗi Điểm Danh 7 Ngày ({streak.day}/7)
              </p>
              <p className="sg-muted text-[10.5px] font-bold">
                Đăng nhập mỗi ngày nhận Vàng, Ngọc Trời, Bùa & Cối Xay Gió Mây!
              </p>
            </div>
            <button
              type="button"
              disabled={busy || !canClaimStreakToday}
              onClick={() => onAction({ type: 'claim_streak' })}
              className="sg-btn-3d sg-btn-3d--gold shrink-0 px-3.5 py-1.5 text-xs"
            >
              {canClaimStreakToday ? 'Điểm Danh!' : 'Đã nhận hôm nay'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {STREAK_DAYS.map((d) => {
              const done = d.day <= streak.day && !canClaimStreakToday
                ? true
                : d.day <= streak.day && streak.lastClaimDayKey === todayKey - 1;
              const isGrand = d.day === 7;
              const bonusSprite = d.decorId
                ? DECOR_BY_ID[d.decorId]?.sprite
                : d.boosterId
                  ? BOOSTER_BY_ID[d.boosterId]?.sprite
                  : UI_ICON_SPRITES.icon_gold;
              return (
                <div
                  key={d.day}
                  className={`sg-card-inner flex flex-col items-center p-2.5 text-center ${
                    isGrand ? 'col-span-2 sm:col-span-3 border-yellow-400' : ''
                  } ${done ? 'opacity-65' : ''}`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="rounded-md bg-sky-600/20 px-1.5 py-0.5 text-[10px] font-black">
                      {d.labelVi}
                    </span>
                    {done ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-hidden="true" />
                    ) : null}
                  </div>
                  <div className="my-1.5">
                    {bonusSprite ? <SkyGardenSprite cell={bonusSprite} size={40} /> : null}
                  </div>
                  <p className="text-[10px] font-extrabold">
                    {[
                      d.rewardGold > 0 ? `+${d.rewardGold}V` : '',
                      d.rewardStarDust > 0 ? `+${d.rewardStarDust}B` : '',
                      d.rewardGems > 0 ? `+${d.rewardGems}N` : '',
                      d.boosterId && d.boosterQty
                        ? `${d.boosterQty}x ${BOOSTER_BY_ID[d.boosterId]?.nameVi ?? d.boosterId}`
                        : '',
                      d.decorId ? DECOR_BY_ID[d.decorId]?.nameVi ?? d.decorId : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* 4. 30-TIER FREE GARDEN PASS & MASTERY RANK CREST */}
      {subTab === 'pass' ? (
        <div className="space-y-2.5">
          <div className="sg-card flex items-center gap-3 p-3">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-2 border-yellow-400/70 bg-[var(--sg-sheet-elevated)]">
              <SkyGardenSprite cell={CAMPAIGN_PROP_SPRITES.mastery_crown} size={46} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <Trophy className="h-3.5 w-3.5 text-yellow-500" aria-hidden="true" />
                <span className="text-xs font-black" style={{ color: masteryRank.badgeColor }}>
                  {masteryRank.titleVi}
                </span>
              </div>
              <p className="mt-0.5 font-mono text-[11px] font-black">
                {passPoints.toLocaleString('vi-VN')} điểm Tinh Thông
                {nextMastery
                  ? ` / ${nextMastery.minPoints.toLocaleString('vi-VN')} (${nextMastery.titleVi})`
                  : ' (Đạt đỉnh!)'}
              </p>
              <p className="sg-muted text-[10px] font-bold">
                100% Miễn phí · Tích điểm qua thu hoạch, Khí Cầu, Hành Trình & Nhiệm Vụ!
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            {GARDEN_PASS_TIERS.map((pt) => {
              const claimed = Boolean(passClaimed[pt.tier]);
              const unlocked = passPoints >= pt.pointsRequired;
              const itemSprite =
                pt.rewardKind === 'booster' && pt.rewardItemId
                  ? BOOSTER_BY_ID[pt.rewardItemId]?.sprite
                  : pt.rewardKind === 'pot' && pt.rewardItemId
                    ? POT_BY_ID[pt.rewardItemId]?.sprite
                    : pt.rewardKind === 'decor' && pt.rewardItemId
                      ? DECOR_BY_ID[pt.rewardItemId]?.sprite
                      : null;
              const itemLabel =
                pt.rewardKind === 'booster' && pt.rewardItemId
                  ? `${pt.rewardItemQty ?? 1}x ${BOOSTER_BY_ID[pt.rewardItemId]?.nameVi}`
                  : pt.rewardKind === 'pot' && pt.rewardItemId
                    ? POT_BY_ID[pt.rewardItemId]?.nameVi
                    : pt.rewardKind === 'decor' && pt.rewardItemId
                      ? DECOR_BY_ID[pt.rewardItemId]?.nameVi
                      : null;

              return (
                <div
                  key={pt.tier}
                  className={`sg-card-inner flex items-center justify-between gap-2 p-2 ${
                    unlocked && !claimed ? 'border-yellow-400 ring-1 ring-yellow-400/50' : ''
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-violet-600/20 font-mono text-[11px] font-black">
                      B{pt.tier}
                    </span>
                    {itemSprite ? (
                      <SkyGardenSprite cell={itemSprite} size={28} />
                    ) : null}
                    <div className="min-w-0">
                      <p className="truncate font-black">
                        {itemLabel ? itemLabel : `Quà Bậc ${pt.tier}`}{' '}
                        {pt.titleVi ? (
                          <span className="inline-flex items-center gap-0.5 text-[10px] text-violet-500">
                            <Sparkles className="h-3 w-3" aria-hidden="true" />
                            {pt.titleVi}
                          </span>
                        ) : null}
                      </p>
                      <p className="sg-muted text-[10px] font-bold">
                        Cần {pt.pointsRequired.toLocaleString('vi-VN')}đ · +{pt.rewardGold}V · +
                        {pt.rewardStarDust}B · +{pt.rewardGems}N
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy || claimed || !unlocked}
                    onClick={() =>
                      onAction({ type: 'claim_garden_pass', passTier: pt.tier })
                    }
                    className="sg-btn-3d sg-btn-3d--emerald min-h-[30px] shrink-0 px-2.5 py-1 text-[10.5px]"
                  >
                    {claimed ? 'Đã nhận' : unlocked ? 'Nhận' : 'Khóa'}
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
