import {
  ACHIEVEMENT_BY_ID,
  BOOSTER_BY_ID,
  CAMPAIGN_STAGE_BY_ID,
  CAMPAIGN_STAGES,
  CHAPTER_CHEST_BY_CHAPTER,
  CHAPTER_CHEST_BY_ID,
  DAILY_CHEST_BY_ID,
  DAILY_CHESTS,
  DECOR_BY_ID,
  GARDEN_PASS_TIERS,
  MILESTONE_BY_ID,
  mutationValueMultiplierBps,
  PET_BY_ID,
  PLANT_BY_ID,
  STREAK_DAYS,
  TIER_CATALOG,
  WEATHER_CATALOG,
} from '@/lib/minigame/skygarden/catalog';
import {
  achievementProgress,
  activePetBonuses,
  activeVisitorAt,
  addMasteryPoints,
  addXp,
  bumpQuest,
  computeFloorBuffs,
  countCompletedDailyQuests,
  floorDiv,
  getUnlockedPlot,
  plotModifiers,
  rollPlotMutation,
  totalCampaignStars,
} from '@/lib/minigame/skygarden/core';
import {
  type GardenActionPayload,
  type GardenActiveBuffs,
  type GardenCampaignProgress,
  type GardenPassState,
  type GardenStreakState,
  type PlotState,
  type SkyGardenState,
  DECORS_PER_TIER,
  MAX_POT_LEVEL,
  NUM_TIERS,
  PLOTS_PER_TIER,
  PROGRESS_MAX,
  WEATHER_CYCLE_SEC,
} from '@/lib/minigame/skygarden/types';

export interface V2ActionOutcome {
  ok: true;
  messageVi: string;
  xpDelta: number;
  affectedPlots?: number[];
  success?: boolean;
}

export type V2ActionResult =
  | V2ActionOutcome
  | { ok: false; error: string }
  | null;

interface V2Containers {
  decorsBag: Record<string, number>;
  floorDecors: Record<number, Array<string | null>>;
  boostersBag: Record<string, number>;
  activeBuffs: GardenActiveBuffs;
  campaign: GardenCampaignProgress;
  streak: GardenStreakState;
  gardenPass: GardenPassState;
  achievementsClaimed: Record<string, boolean>;
  dailyChestsClaimed: Record<string, boolean>;
  visitorClaims: Record<string, boolean>;
}

function ensureV2Containers(s: SkyGardenState): V2Containers {
  if (!s.decorsBag) s.decorsBag = {};
  if (!s.floorDecors) s.floorDecors = {};
  if (!s.boostersBag) s.boostersBag = {};
  if (!s.activeBuffs) s.activeBuffs = {};
  if (!s.campaign) {
    s.campaign = { starsByStage: {}, bestScoreByStage: {}, claimedChapterChests: {} };
  }
  if (!s.streak) s.streak = { day: 0, lastClaimDayKey: 0 };
  if (!s.gardenPass) s.gardenPass = { points: 0, claimedTiers: {} };
  if (!s.achievementsClaimed) s.achievementsClaimed = {};
  if (!s.dailyChestsClaimed) s.dailyChestsClaimed = {};
  if (!s.visitorClaims) s.visitorClaims = {};
  return {
    decorsBag: s.decorsBag,
    floorDecors: s.floorDecors,
    boostersBag: s.boostersBag,
    activeBuffs: s.activeBuffs,
    campaign: s.campaign,
    streak: s.streak,
    gardenPass: s.gardenPass,
    achievementsClaimed: s.achievementsClaimed,
    dailyChestsClaimed: s.dailyChestsClaimed,
    visitorClaims: s.visitorClaims,
  };
}

export function harvestPlotInternal(
  s: SkyGardenState,
  pl: PlotState,
): { xpDelta: number; plantName: string; mutation: string; yieldCount: number } {
  const spec = pl.plantId ? PLANT_BY_ID[pl.plantId] : undefined;
  if (!spec) {
    return { xpDelta: 0, plantName: '', mutation: 'none', yieldCount: 0 };
  }
  const tierIdx = Math.min(NUM_TIERS - 1, Math.floor(pl.plotIndex / PLOTS_PER_TIER));
  const fBuff = computeFloorBuffs(s, tierIdx);
  const mods = plotModifiers(pl);
  const petBonus = activePetBonuses(s);

  let yieldCount = Math.max(1, 2 - pl.stolenCount);
  if (pl.boostFert) yieldCount += 2;
  if (pl.potId === 'galaxy_throne' && pl.potLevel >= MAX_POT_LEVEL) yieldCount += 1;

  s.crops[spec.id] = (s.crops[spec.id] ?? 0) + yieldCount;
  s.discoveredPlants[spec.id] = true;

  const totalGoldBonusBps =
    mods.goldBonusBps + fBuff.goldBonusBps + petBonus.goldBonusBps;
  let bonusGold = Math.floor((spec.baseSell * totalGoldBonusBps) / 10000);

  const mut = pl.mutation;
  let dustGain = 1 + fBuff.bonusDustHarvest;
  let masteryGain = 10;
  if (mut !== 'none') {
    const rareKey = `${spec.id}:${mut}`;
    s.rareCrops[rareKey] = (s.rareCrops[rareKey] ?? 0) + 1;
    s.discoveredMutations[mut] = true;
    s.stats.rareHarvests += 1;
    dustGain = (mut === 'prism' ? 5 : 3) + fBuff.bonusDustHarvest;
    masteryGain += 15;
    bonusGold += Math.floor(
      (spec.baseSell * (mutationValueMultiplierBps(mut) - 10000)) / 20000,
    );
  }
  s.starDust += dustGain;
  if (bonusGold > 0) s.gold += bonusGold;

  const totalXpBps =
    (s.weather.xpBonusBps ?? 0) +
    mods.xpBonusBps +
    fBuff.xpBonusBps +
    petBonus.xpBonusBps;
  const xpDelta = Math.max(
    1,
    Math.floor((spec.xp * (10000 + totalXpBps)) / 10000),
  );
  addXp(s, xpDelta);
  addMasteryPoints(s, masteryGain);
  s.stats.totalHarvests += 1;
  bumpQuest(s, 'harvest_crops', 1);

  pl.plantId = undefined;
  pl.progress = 0;
  pl.progressRem = 0;
  pl.watered = false;
  pl.mutation = 'none';
  pl.pest = 'none';
  pl.stealLocked = false;
  pl.stolenCount = 0;
  pl.boostFert = undefined;
  pl.boostMut = undefined;

  return { xpDelta, plantName: spec.nameVi, mutation: mut, yieldCount };
}

function grantRewardItem(
  s: SkyGardenState,
  v2: V2Containers,
  kind?: string,
  itemId?: string,
  qty = 1,
): void {
  if (!kind || !itemId || qty <= 0) return;
  if (kind === 'booster') {
    v2.boostersBag[itemId] = (v2.boostersBag[itemId] ?? 0) + qty;
  } else if (kind === 'pot') {
    s.sparePots[itemId] = (s.sparePots[itemId] ?? 0) + qty;
  } else if (kind === 'decor') {
    v2.decorsBag[itemId] = (v2.decorsBag[itemId] ?? 0) + qty;
  } else if (kind === 'pet' && PET_BY_ID[itemId]) {
    if (!s.pets[itemId]) s.pets[itemId] = { petId: itemId, unlocked: false, stage: 0 };
    if (!s.pets[itemId].unlocked) {
      s.pets[itemId].unlocked = true;
      s.pets[itemId].stage = 1;
    } else {
      s.gold += 1800;
    }
  }
}

function resolveBatchIndices(s: SkyGardenState, p: GardenActionPayload): number[] {
  const limit = Math.min(s.plots.length, s.unlockedTiers * PLOTS_PER_TIER);
  if (Array.isArray(p.plotIndices) && p.plotIndices.length > 0) {
    const out: number[] = [];
    const seen = new Set<number>();
    for (const idx of p.plotIndices) {
      if (Number.isInteger(idx) && idx >= 0 && idx < limit && !seen.has(idx)) {
        seen.add(idx);
        out.push(idx);
      }
    }
    return out;
  }
  let start = 0;
  let end = limit;
  if (
    typeof p.tierIndex === 'number' &&
    p.tierIndex >= 0 &&
    p.tierIndex < s.unlockedTiers
  ) {
    start = p.tierIndex * PLOTS_PER_TIER;
    end = Math.min(limit, start + PLOTS_PER_TIER);
  }
  return Array.from({ length: Math.max(0, end - start) }, (_, i) => start + i);
}

export function applyGardenActionV2(
  s: SkyGardenState,
  actType: string,
  payload: GardenActionPayload,
  safeNow: number,
): V2ActionResult {
  const v2 = ensureV2Containers(s);
  const fail = (error: string) => ({ ok: false as const, error });

  switch (actType) {
    case 'buy_decor': {
      const decorId = (payload.decorId || payload.itemId || '').trim();
      const spec = DECOR_BY_ID[decorId];
      if (!spec) return fail('Vật trang trí mây không hợp lệ');
      const qty = Math.max(1, Math.min(20, Math.floor(payload.quantity || 1)));
      const total = spec.cost * qty;
      if (s.gold < total) return fail('Không đủ Vàng mua trang trí');
      s.gold -= total;
      v2.decorsBag[decorId] = (v2.decorsBag[decorId] ?? 0) + qty;
      return { ok: true, messageVi: `Đã mua ${qty}x ${spec.nameVi}`, xpDelta: 0 };
    }
    case 'place_decor': {
      const tier = Math.floor(payload.tierIndex ?? -1);
      const slot = Math.floor(payload.decorSlot ?? -1);
      if (tier < 0 || tier >= s.unlockedTiers) return fail('Tầng mây chưa được mở khóa');
      if (slot < 0 || slot >= DECORS_PER_TIER) return fail('Vị trí đặt trang trí không hợp lệ');
      const decorId = (payload.decorId || payload.itemId || '').trim();
      const spec = DECOR_BY_ID[decorId];
      if (!spec) return fail('Vật trang trí không hợp lệ');
      if ((v2.decorsBag[decorId] ?? 0) <= 0) {
        if (s.gold < spec.cost) return fail('Không đủ Vàng mua trang trí');
        s.gold -= spec.cost;
      } else {
        v2.decorsBag[decorId] -= 1;
      }
      if (!v2.floorDecors[tier] || v2.floorDecors[tier].length < DECORS_PER_TIER) {
        v2.floorDecors[tier] = Array.from(
          { length: DECORS_PER_TIER },
          (_, i) => v2.floorDecors[tier]?.[i] ?? null,
        );
      }
      const prev = v2.floorDecors[tier][slot];
      if (prev) v2.decorsBag[prev] = (v2.decorsBag[prev] ?? 0) + 1;
      v2.floorDecors[tier][slot] = decorId;
      return {
        ok: true,
        messageVi: `Đã đặt ${spec.nameVi} tại ${TIER_CATALOG[tier].nameVi} (ô trang trí #${slot + 1})`,
        xpDelta: 0,
      };
    }
    case 'remove_decor': {
      const tier = Math.floor(payload.tierIndex ?? -1);
      const slot = Math.floor(payload.decorSlot ?? -1);
      if (tier < 0 || tier >= s.unlockedTiers || slot < 0 || slot >= DECORS_PER_TIER) {
        return fail('Vị trí trang trí không hợp lệ');
      }
      const prev = v2.floorDecors[tier]?.[slot];
      if (!prev) return fail('Ô trang trí này đang trống');
      v2.floorDecors[tier][slot] = null;
      v2.decorsBag[prev] = (v2.decorsBag[prev] ?? 0) + 1;
      return { ok: true, messageVi: `Đã cất ${DECOR_BY_ID[prev]?.nameVi ?? prev} về kho`, xpDelta: 0 };
    }
    case 'buy_booster': {
      const boosterId = (payload.boosterId || payload.itemId || '').trim();
      const spec = BOOSTER_BY_ID[boosterId];
      if (!spec) return fail('Vật phẩm hỗ trợ không hợp lệ');
      const qty = Math.max(1, Math.min(50, Math.floor(payload.quantity || 1)));
      const totalGold = spec.costGold * qty;
      if (s.gold >= totalGold) {
        s.gold -= totalGold;
      } else if (spec.costGems > 0 && s.gems >= spec.costGems * qty) {
        s.gems -= spec.costGems * qty;
      } else {
        return fail('Không đủ Vàng hoặc Ngọc mua vật phẩm');
      }
      v2.boostersBag[boosterId] = (v2.boostersBag[boosterId] ?? 0) + qty;
      return { ok: true, messageVi: `Đã mua ${qty}x ${spec.nameVi}`, xpDelta: 0 };
    }
    case 'use_booster': {
      const boosterId = (payload.boosterId || payload.itemId || '').trim();
      const spec = BOOSTER_BY_ID[boosterId];
      if (!spec) return fail('Vật phẩm hỗ trợ không hợp lệ');
      const consumeOrBuy = () => {
        if ((v2.boostersBag[boosterId] ?? 0) > 0) {
          v2.boostersBag[boosterId] -= 1;
          return true;
        }
        if (s.gold >= spec.costGold) {
          s.gold -= spec.costGold;
          return true;
        }
        if (spec.costGems > 0 && s.gems >= spec.costGems) {
          s.gems -= spec.costGems;
          return true;
        }
        return false;
      };

      if (boosterId === 'quick_dew') {
        const pl = getUnlockedPlot(s, payload.plotIndex);
        if (!pl || !pl.plantId) return fail('Cần chọn ô đang có cây trồng');
        if (pl.progress >= PROGRESS_MAX) return fail('Cây đã chín rồi');
        if (!consumeOrBuy()) return fail('Không đủ tài nguyên');
        pl.watered = true;
        pl.progress += 4000;
        if (pl.progress >= PROGRESS_MAX) {
          pl.progress = PROGRESS_MAX;
          pl.progressRem = 0;
          const plant = PLANT_BY_ID[pl.plantId];
          const mods = plotModifiers(pl);
          const petBonus = activePetBonuses(s);
          const tierIdx = Math.min(NUM_TIERS - 1, Math.floor(pl.plotIndex / PLOTS_PER_TIER));
          const fBuff = computeFloorBuffs(s, tierIdx);
          rollPlotMutation(
            s.gardenSeed,
            pl,
            plant,
            s.weather,
            mods.mutBps + petBonus.mutBps + fBuff.mutBps,
            floorDiv(safeNow, WEATHER_CYCLE_SEC),
            s.activePetId,
          );
        }
        return {
          ok: true,
          messageVi: `Dùng ${spec.nameVi} trên ô #${pl.plotIndex + 1} (+40% trưởng thành!)`,
          xpDelta: 0,
          affectedPlots: [pl.plotIndex],
        };
      }
      if (boosterId === 'golden_fertilizer') {
        const pl = getUnlockedPlot(s, payload.plotIndex);
        if (!pl || !pl.plantId) return fail('Cần chọn ô đang có cây trồng');
        if (pl.boostFert) return fail('Ô này đã được bón phân rồi');
        if (!consumeOrBuy()) return fail('Không đủ tài nguyên');
        pl.boostFert = true;
        return {
          ok: true,
          messageVi: `Bón ${spec.nameVi} tại ô #${pl.plotIndex + 1} (+2 sản lượng khi thu hoạch!)`,
          xpDelta: 0,
          affectedPlots: [pl.plotIndex],
        };
      }
      if (boosterId === 'mutation_serum') {
        const pl = getUnlockedPlot(s, payload.plotIndex);
        if (!pl || !pl.plantId) return fail('Cần chọn ô đang có cây trồng');
        if (pl.progress >= PROGRESS_MAX) return fail('Cây đã chín rồi');
        if (pl.boostMut) return fail('Ô này đã kích hoạt Tinh Chất Đột Biến rồi');
        if (!consumeOrBuy()) return fail('Không đủ tài nguyên');
        pl.boostMut = true;
        return {
          ok: true,
          messageVi: `Kích hoạt ${spec.nameVi} tại ô #${pl.plotIndex + 1} (+35% đột biến & mở Lăng Kính!)`,
          xpDelta: 0,
          affectedPlots: [pl.plotIndex],
        };
      }
      if (boosterId === 'pest_ward_bell') {
        if (!consumeOrBuy()) return fail('Không đủ tài nguyên');
        const base = Math.max(safeNow, v2.activeBuffs.pestWardUntilSec ?? 0);
        v2.activeBuffs.pestWardUntilSec = base + 900;
        return { ok: true, messageVi: `Rung ${spec.nameVi}! Bảo vệ toàn vườn 15 phút`, xpDelta: 0 };
      }
      if (boosterId === 'rain_caller_scroll') {
        if (!consumeOrBuy()) return fail('Không đủ tài nguyên');
        v2.activeBuffs.weatherOverrideId = 'rainy';
        v2.activeBuffs.weatherOverrideUntilSec = safeNow + 300;
        s.weather = WEATHER_CATALOG.rainy;
        const limit = Math.min(s.plots.length, s.unlockedTiers * PLOTS_PER_TIER);
        for (let i = 0; i < limit; i += 1) {
          if (s.plots[i].plantId && s.plots[i].progress < PROGRESS_MAX) {
            s.plots[i].watered = true;
          }
        }
        return { ok: true, messageVi: 'Kích hoạt Cuộn Gọi Mưa! Mưa Rào tự tưới toàn vườn 5 phút', xpDelta: 0 };
      }
      if (boosterId === 'meteor_charm') {
        if (!consumeOrBuy()) return fail('Không đủ tài nguyên');
        v2.activeBuffs.weatherOverrideId = 'meteor_shower';
        v2.activeBuffs.weatherOverrideUntilSec = safeNow + 300;
        s.weather = WEATHER_CATALOG.meteor_shower;
        return { ok: true, messageVi: 'Kích hoạt Bùa Mưa Sao Băng! +50% tốc, +14% đột biến 5 phút', xpDelta: 0 };
      }
      if (boosterId === 'lucky_clover_talisman') {
        if (!consumeOrBuy()) return fail('Không đủ tài nguyên');
        v2.activeBuffs.luckyEnhanceCharges = (v2.activeBuffs.luckyEnhanceCharges ?? 0) + 1;
        return { ok: true, messageVi: 'Kích hoạt Bùa Cỏ Bốn Lá (+25% cường hóa kế tiếp)!', xpDelta: 0 };
      }
      if (boosterId === 'auto_harvester_drone') {
        const limit = Math.min(s.plots.length, s.unlockedTiers * PLOTS_PER_TIER);
        let readyCount = 0;
        for (let i = 0; i < limit; i += 1) {
          const pl = s.plots[i];
          if (pl.plantId && (pl.progress >= PROGRESS_MAX || !pl.watered)) readyCount += 1;
        }
        if (readyCount === 0) return fail('Chưa có cây chín hoặc ô khô cần chăm sóc');
        if (!consumeOrBuy()) return fail('Không đủ tài nguyên');
        let harvested = 0;
        let watered = 0;
        let totalXp = 0;
        const affected: number[] = [];
        for (let i = 0; i < limit; i += 1) {
          const pl = s.plots[i];
          if (!pl.plantId) continue;
          if (pl.progress >= PROGRESS_MAX) {
            const h = harvestPlotInternal(s, pl);
            harvested += 1;
            totalXp += h.xpDelta;
            affected.push(i);
          } else if (!pl.watered) {
            pl.watered = true;
            addXp(s, 4);
            bumpQuest(s, 'water_plots', 1);
            watered += 1;
            totalXp += 4;
            affected.push(i);
          }
        }
        return {
          ok: true,
          messageVi: `Ong Máy hoàn tất! Thu hoạch ${harvested} cây và tưới ${watered} chậu (+${totalXp} XP)`,
          xpDelta: totalXp,
          affectedPlots: affected,
        };
      }
      return fail('Vật phẩm hỗ trợ không hợp lệ');
    }
    case 'batch_harvest': {
      const indices = resolveBatchIndices(s, payload);
      const affected: number[] = [];
      let totalXp = 0;
      for (const idx of indices) {
        const pl = s.plots[idx];
        if (pl.plantId && pl.progress >= PROGRESS_MAX) {
          const h = harvestPlotInternal(s, pl);
          totalXp += h.xpDelta;
          affected.push(idx);
        }
      }
      if (affected.length === 0) return fail('Chưa có cây chín để thu hoạch');
      return {
        ok: true,
        messageVi: `Thu hoạch nhanh ${affected.length} cây thành công (+${totalXp} XP)!`,
        xpDelta: totalXp,
        affectedPlots: affected,
      };
    }
    case 'batch_water': {
      const indices = resolveBatchIndices(s, payload);
      const affected: number[] = [];
      for (const idx of indices) {
        const pl = s.plots[idx];
        if (pl.plantId && !pl.watered && pl.progress < PROGRESS_MAX) {
          pl.watered = true;
          addXp(s, 4);
          bumpQuest(s, 'water_plots', 1);
          affected.push(idx);
        }
      }
      if (affected.length === 0) return fail('Không có ô cây nào cần tưới');
      return {
        ok: true,
        messageVi: `Tưới nước nhanh ${affected.length} chậu (+${affected.length * 4} XP)!`,
        xpDelta: affected.length * 4,
        affectedPlots: affected,
      };
    }
    case 'batch_plant': {
      const plantId = (payload.plantId || payload.itemId || '').trim();
      const spec = PLANT_BY_ID[plantId];
      if (!spec) return fail('Loài cây không hợp lệ');
      const indices = resolveBatchIndices(s, payload);
      const affected: number[] = [];
      const isStormOrRain = s.weather.id === 'rainy' || s.weather.id === 'aurora_storm';
      for (const idx of indices) {
        const pl = s.plots[idx];
        if (!pl.potId || pl.plantId) continue;
        if ((s.seeds[plantId] ?? 0) > 0) {
          s.seeds[plantId] -= 1;
        } else {
          if (spec.isHybrid && !s.discoveredPlants[plantId]) break;
          if (!spec.isHybrid && spec.tier >= s.unlockedTiers) break;
          if (s.gold < spec.seedCost) break;
          s.gold -= spec.seedCost;
        }
        const tierIdx = Math.min(NUM_TIERS - 1, Math.floor(idx / PLOTS_PER_TIER));
        const autoWater =
          s.weather.autoWater ||
          (isStormOrRain && (TIER_CATALOG[tierIdx].autoWaterOnStorm || pl.potId === 'thunder_gold'));
        s.plantCounter += 1;
        pl.plantId = plantId;
        pl.plantSeq = s.plantCounter;
        pl.progress = 0;
        pl.progressRem = 0;
        pl.watered = autoWater;
        pl.mutation = 'none';
        pl.pest = 'none';
        pl.stealLocked = false;
        pl.stolenCount = 0;
        pl.boostFert = undefined;
        pl.boostMut = undefined;
        s.discoveredPlants[plantId] = true;
        affected.push(idx);
      }
      if (affected.length === 0) return fail('Không thể gieo vào các ô đã chọn');
      return { ok: true, messageVi: `Gieo nhanh ${affected.length}x ${spec.nameVi} thành công!`, xpDelta: 0, affectedPlots: affected };
    }
    case 'claim_streak': {
      const todayKey = floorDiv(safeNow, 86400);
      if (v2.streak.lastClaimDayKey === todayKey) return fail('Bạn đã điểm danh hôm nay rồi');
      const nextDay =
        v2.streak.lastClaimDayKey === todayKey - 1 && v2.streak.day >= 1 && v2.streak.day < 7
          ? v2.streak.day + 1
          : 1;
      const rew = STREAK_DAYS[nextDay - 1];
      s.streak = { day: nextDay, lastClaimDayKey: todayKey };
      s.gold += rew.rewardGold;
      s.starDust += rew.rewardStarDust;
      s.gems += rew.rewardGems;
      if (rew.boosterId && rew.boosterQty) {
        v2.boostersBag[rew.boosterId] = (v2.boostersBag[rew.boosterId] ?? 0) + rew.boosterQty;
      }
      if (rew.decorId) {
        v2.decorsBag[rew.decorId] = (v2.decorsBag[rew.decorId] ?? 0) + 1;
      }
      const xpGain = 30 + nextDay * 15;
      addXp(s, xpGain);
      addMasteryPoints(s, 40 * nextDay);
      return { ok: true, messageVi: `Nhận thưởng điểm danh Ngày ${nextDay}/7 thành công!`, xpDelta: xpGain };
    }
    case 'claim_garden_pass': {
      const tier = Math.floor(payload.passTier ?? -1);
      const spec = GARDEN_PASS_TIERS.find((t) => t.tier === tier);
      if (!spec) return fail('Mốc Vé Vườn Mây không hợp lệ');
      if (v2.gardenPass.claimedTiers[tier]) return fail('Đã nhận mốc này rồi');
      if (v2.gardenPass.points < spec.pointsRequired) return fail('Chưa đủ điểm Tinh Thông');
      v2.gardenPass.claimedTiers[tier] = true;
      s.gold += spec.rewardGold;
      s.starDust += spec.rewardStarDust;
      s.gems += spec.rewardGems;
      grantRewardItem(s, v2, spec.rewardKind, spec.rewardItemId, spec.rewardItemQty ?? 1);
      return { ok: true, messageVi: `Đã nhận thưởng Vé Vườn Mây Bậc ${tier}!`, xpDelta: 0 };
    }
    case 'claim_chapter_chest': {
      const cid = (payload.chapterId || payload.chestId || (payload.chapter ? `ch${payload.chapter}` : '')).trim();
      const spec = CHAPTER_CHEST_BY_ID[cid] ?? (payload.chapter ? CHAPTER_CHEST_BY_CHAPTER[payload.chapter] : undefined);
      if (!spec) return fail('Rương Chương không hợp lệ');
      if (v2.campaign.claimedChapterChests[spec.id]) return fail('Đã mở Rương Chương này');
      if (totalCampaignStars(s) < spec.starsRequired) return fail(`Cần đủ ${spec.starsRequired} Sao Hành Trình`);
      v2.campaign.claimedChapterChests[spec.id] = true;
      s.gold += spec.rewardGold;
      s.starDust += spec.rewardStarDust;
      s.gems += spec.rewardGems;
      if (spec.boosterId && spec.boosterQty) {
        v2.boostersBag[spec.boosterId] = (v2.boostersBag[spec.boosterId] ?? 0) + spec.boosterQty;
      }
      const xpGain = 60 + spec.chapter * 30;
      addXp(s, xpGain);
      addMasteryPoints(s, 100);
      return { ok: true, messageVi: `Mở Rương Chương ${spec.chapter} (${spec.starsRequired} Sao) thành công!`, xpDelta: xpGain };
    }
    case 'claim_achievement': {
      const aid = (payload.achievementId || payload.milestoneId || '').trim();
      const spec = ACHIEVEMENT_BY_ID[aid];
      if (!spec) return fail('Thành tựu không tồn tại');
      if (v2.achievementsClaimed[aid] || s.claimedAlmanacMilestones[aid]) return fail('Đã nhận thưởng thành tựu này');
      if (achievementProgress(s, spec) < spec.target) return fail('Chưa đạt mục tiêu thành tựu');
      v2.achievementsClaimed[aid] = true;
      if (MILESTONE_BY_ID[aid]) s.claimedAlmanacMilestones[aid] = true;
      s.gold += spec.rewardGold;
      s.starDust += spec.rewardStarDust;
      s.gems += spec.rewardGems;
      addXp(s, spec.rewardXp);
      addMasteryPoints(s, 50);
      return { ok: true, messageVi: `Hoàn thành Thành Tựu: ${spec.labelVi}!`, xpDelta: spec.rewardXp };
    }
    case 'claim_daily_chest': {
      let cid = (payload.chestId || '').trim();
      if (!cid && typeof payload.chestIndex === 'number' && DAILY_CHESTS[payload.chestIndex]) {
        cid = DAILY_CHESTS[payload.chestIndex].id;
      }
      if (cid === '2' || cid === '4' || cid === '6') cid = `daily_${cid}`;
      const spec = DAILY_CHEST_BY_ID[cid];
      if (!spec) return fail('Rương Ngày không hợp lệ');
      if (v2.dailyChestsClaimed[spec.id]) return fail('Đã mở Rương Ngày này hôm nay');
      if (countCompletedDailyQuests(s) < spec.requiredCount) {
        return fail(`Cần hoàn thành ${spec.requiredCount} nhiệm vụ ngày`);
      }
      v2.dailyChestsClaimed[spec.id] = true;
      s.gold += spec.rewardGold;
      s.starDust += spec.rewardStarDust;
      s.gems += spec.rewardGems;
      if (spec.boosterId && spec.boosterQty) {
        v2.boostersBag[spec.boosterId] = (v2.boostersBag[spec.boosterId] ?? 0) + spec.boosterQty;
      }
      addMasteryPoints(s, spec.masteryPoints);
      addXp(s, 35);
      return { ok: true, messageVi: `Mở Rương Ngày (${spec.requiredCount}/6 nhiệm vụ) thành công!`, xpDelta: 35 };
    }
    case 'trade_visitor': {
      const active = activeVisitorAt(s.gardenSeed, safeNow);
      const idx = Math.floor(payload.offerIndex ?? -1);
      const offer = active.visitor.offers[idx];
      if (!offer) return fail('Ưu đãi Thương Nhân không hợp lệ');
      const claimKey = `${active.epoch}:${idx}`;
      if (v2.visitorClaims[claimKey]) return fail('Bạn đã đổi ưu đãi này trong đợt hiện tại');
      if (offer.costKind === 'gold') {
        if (s.gold < offer.costAmount) return fail('Không đủ Vàng giao dịch');
        s.gold -= offer.costAmount;
      } else if (offer.costKind === 'dust') {
        if (s.starDust < offer.costAmount) return fail('Không đủ Bụi Sao giao dịch');
        s.starDust -= offer.costAmount;
      } else if (offer.costKind === 'gems') {
        if (s.gems < offer.costAmount) return fail('Không đủ Ngọc Trời giao dịch');
        s.gems -= offer.costAmount;
      } else {
        return fail('Loại phí giao dịch không hợp lệ');
      }
      v2.visitorClaims[claimKey] = true;
      for (const k of Object.keys(v2.visitorClaims)) {
        const ep = Number(k.split(':')[0]);
        if (Number.isFinite(ep) && ep < active.epoch - 4) delete v2.visitorClaims[k];
      }
      if (offer.rewardKind === 'gems') s.gems += offer.rewardQty;
      else if (offer.rewardKind === 'gold') s.gold += offer.rewardQty;
      else grantRewardItem(s, v2, offer.rewardKind, offer.rewardId, offer.rewardQty);
      if (offer.bonusStarDust) s.starDust += offer.bonusStarDust;
      addXp(s, 25);
      addMasteryPoints(s, 25);
      return { ok: true, messageVi: `Giao dịch thành công với ${active.visitor.nameVi}: ${offer.labelVi}`, xpDelta: 25 };
    }
    case 'complete_campaign_stage': {
      const stageId = (payload.stageId || '').trim();
      const spec = CAMPAIGN_STAGE_BY_ID[stageId];
      if (!spec) return fail('Ải Hành Trình Mây không tồn tại');
      const stars = Math.floor(payload.stars ?? 0);
      const score = Math.floor(payload.score ?? 0);
      if (stars < 1 || stars > 3 || score < 0 || score > 5_000_000) {
        return fail('Số sao hoặc điểm màn chơi không hợp lệ');
      }
      if (spec.index > 1) {
        const prevStage = CAMPAIGN_STAGES[spec.index - 2];
        if ((v2.campaign.starsByStage[prevStage.id] ?? 0) < 1) {
          return fail('Cần vượt qua ải trước đó trước');
        }
      }
      const prevStars = v2.campaign.starsByStage[stageId] ?? 0;
      let xpGain = 0;
      if (prevStars === 0) {
        s.gold += spec.firstClearGold;
        s.starDust += spec.firstClearDust;
        s.gems += spec.firstClearGems;
        xpGain = 50 + spec.index * 15;
        addXp(s, xpGain);
        addMasteryPoints(s, 60 + stars * 30);
      } else if (stars > prevStars) {
        xpGain = (stars - prevStars) * 25;
        addXp(s, xpGain);
        addMasteryPoints(s, (stars - prevStars) * 30);
      } else {
        xpGain = 15;
        addXp(s, xpGain);
        addMasteryPoints(s, 15);
      }
      if (stars > prevStars) v2.campaign.starsByStage[stageId] = stars;
      if (score > (v2.campaign.bestScoreByStage[stageId] ?? 0)) {
        v2.campaign.bestScoreByStage[stageId] = score;
      }
      if (stars === 3 && prevStars < 3) {
        grantRewardItem(s, v2, spec.masteryRewardKind, spec.masteryRewardId, spec.masteryRewardQty);
      }
      bumpQuest(s, 'campaign_stage', 1);
      return { ok: true, messageVi: `Hoàn thành ải ${spec.id} (${spec.titleVi}) đạt ${stars}/3 Sao!`, xpDelta: xpGain };
    }
    default:
      return null;
  }
}
