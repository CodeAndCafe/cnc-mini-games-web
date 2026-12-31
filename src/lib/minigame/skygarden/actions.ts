import {
  applyGardenActionV2,
  harvestPlotInternal,
} from '@/lib/minigame/skygarden/actionsV2';
import {
  BOOSTER_BY_ID,
  DECOR_BY_ID,
  enhancePotCost,
  enhanceSuccessBps,
  GEM_BY_ID,
  HYBRID_RECIPE_BY_AB,
  MACHINE_BY_ID,
  MILESTONE_BY_ID,
  mutationValueMultiplierBps,
  PET_BY_ID,
  PLANT_BY_ID,
  POT_BY_ID,
  PRODUCT_BY_ID,
  TIER_CATALOG,
} from '@/lib/minigame/skygarden/catalog';
import {
  activePetBonuses,
  addMasteryPoints,
  addXp,
  advanceGarden,
  bumpQuest,
  computeProsperityScore,
  enforceGardenInvariants,
  generateAirshipOrder,
  getUnlockedPlot,
  globalAirshipDecorBonus,
  marketPriceMultBps,
  recordActionId,
  skyHash32,
  totalCampaignStars,
} from '@/lib/minigame/skygarden/core';
import {
  type GardenActionPayload,
  type GardenActionResult,
  type MutationTier,
  type SkyGardenState,
  HYBRID_CRAFT_SEC,
  MAX_PET_STAGE,
  MAX_POT_LEVEL,
  NUM_TIERS,
  PLOTS_PER_TIER,
  PROGRESS_MAX,
} from '@/lib/minigame/skygarden/types';

export function applyGardenAction(
  s: SkyGardenState,
  payload: GardenActionPayload,
  nowSec = Math.floor(Date.now() / 1000),
): { ok: true; result: GardenActionResult } | { ok: false; error: string } {
  const safeNow = Math.max(s.lastTickSec, Math.floor(nowSec));
  advanceGarden(s, s.lastTickSec, safeNow);

  const actId = (payload.actionId ?? '').trim();
  if (actId && s.appliedActionIds.includes(actId)) {
    return {
      ok: true,
      result: {
        deduplicated: true,
        actionType: payload.type,
        messageVi: 'Hành động đã được xử lý trước đó',
        success: true,
      },
    };
  }

  const goldBefore = s.gold;
  const dustBefore = s.starDust;
  const gemsBefore = s.gems;
  const actType = (payload.type ?? '').trim().toLowerCase();
  let success = true;
  let xpDelta = 0;
  let messageVi = '';
  let affectedPlots: number[] | undefined;

  const fail = (error: string) => ({ ok: false as const, error });

  const v2Outcome = applyGardenActionV2(s, actType, payload, safeNow);
  if (v2Outcome !== null) {
    if (!v2Outcome.ok) return v2Outcome;
    messageVi = v2Outcome.messageVi;
    xpDelta = v2Outcome.xpDelta;
    affectedPlots = v2Outcome.affectedPlots;
    success = v2Outcome.success ?? true;
  } else {
    switch (actType) {
      case 'unlock_tier': {
        if (s.unlockedTiers >= NUM_TIERS) {
          return fail(`Đã mở tối đa ${NUM_TIERS} tầng mây`);
        }
        const target = s.unlockedTiers;
        if (payload.tierIndex !== undefined && payload.tierIndex !== target) {
          return fail('Cần mở khóa tầng mây theo thứ tự');
        }
        const spec = TIER_CATALOG[target];
        const freeByLevelOrStars =
          s.level >= spec.unlockLevel ||
          (spec.unlockStars > 0 && totalCampaignStars(s) >= spec.unlockStars);
        const cost = freeByLevelOrStars ? 0 : spec.unlockGold;
        if (s.gold < cost) return fail('Không đủ Vàng để mở tầng mây');
        s.gold -= cost;
        s.unlockedTiers += 1;
        xpDelta = 40 + target * 20;
        addXp(s, xpDelta);
        messageVi = `Mở khóa thành công ${spec.nameVi}!`;
        break;
      }
      case 'place_pot': {
        const pl = getUnlockedPlot(s, payload.plotIndex);
        if (!pl) return fail('Ô trồng không hợp lệ hoặc tầng chưa mở');
        const potId = (payload.potId || payload.itemId || '').trim();
        const spec = POT_BY_ID[potId];
        if (!spec) return fail('Chậu không hợp lệ');
        if (pl.plantId) return fail('Ô này đang có cây trồng');
        if ((s.sparePots[potId] ?? 0) <= 0) {
          if (s.gold < spec.cost) return fail('Không đủ Vàng để mua chậu');
          s.gold -= spec.cost;
        } else {
          s.sparePots[potId] -= 1;
        }
        if (pl.potId) {
          s.sparePots[pl.potId] = (s.sparePots[pl.potId] ?? 0) + 1;
        }
        pl.potId = potId;
        pl.potLevel = 0;
        pl.potPityBps = 0;
        pl.gemId = undefined;
        messageVi = `Đã đặt ${spec.nameVi} tại ô #${pl.plotIndex + 1}`;
        break;
      }
      case 'buy_item': {
        const qty = Math.max(1, Math.min(99, Math.floor(payload.quantity || 1)));
        const itemId = (payload.itemId || '').trim();
        const kind = (payload.itemKind || '').trim().toLowerCase();
        if (kind === 'decor' || (!kind && DECOR_BY_ID[itemId])) {
          const decRes = applyGardenActionV2(
            s,
            'buy_decor',
            { ...payload, decorId: itemId, quantity: qty },
            safeNow,
          );
          if (!decRes || !decRes.ok) return fail(decRes ? decRes.error : 'Trang trí không hợp lệ');
          messageVi = decRes.messageVi;
        } else if (kind === 'booster' || (!kind && BOOSTER_BY_ID[itemId])) {
          const bRes = applyGardenActionV2(
            s,
            'buy_booster',
            { ...payload, boosterId: itemId, quantity: qty },
            safeNow,
          );
          if (!bRes || !bRes.ok) return fail(bRes ? bRes.error : 'Vật phẩm không hợp lệ');
          messageVi = bRes.messageVi;
        } else if (kind === 'pot' || (!kind && POT_BY_ID[itemId])) {
          const spec = POT_BY_ID[itemId];
          if (!spec) return fail('Chậu không hợp lệ');
          const total = spec.cost * qty;
          if (s.gold < total) return fail('Không đủ Vàng');
          s.gold -= total;
          s.sparePots[itemId] = (s.sparePots[itemId] ?? 0) + qty;
          messageVi = `Đã mua ${qty}x ${spec.nameVi}`;
        } else if (kind === 'gem' || (!kind && GEM_BY_ID[itemId])) {
          const spec = GEM_BY_ID[itemId];
          if (!spec) return fail('Ngọc không hợp lệ');
          const totalGold = spec.costGold * qty;
          if (s.gold >= totalGold) {
            s.gold -= totalGold;
          } else if (s.gems >= spec.costGems * qty) {
            s.gems -= spec.costGems * qty;
          } else {
            return fail('Không đủ Vàng hoặc Ngọc');
          }
          s.gemsBag[itemId] = (s.gemsBag[itemId] ?? 0) + qty;
          messageVi = `Đã mua ${qty}x ${spec.nameVi}`;
        } else {
          const spec = PLANT_BY_ID[itemId];
          if (!spec) return fail('Hạt giống không hợp lệ');
          if (spec.isHybrid && !s.discoveredPlants[itemId]) {
            return fail('Cần lai tạo mở khóa giống bí mật này trước');
          }
          if (!spec.isHybrid && spec.tier >= s.unlockedTiers) {
            return fail('Cần mở khóa tầng mây cao hơn');
          }
          const total = spec.seedCost * qty;
          if (s.gold < total) return fail('Không đủ Vàng mua hạt');
          s.gold -= total;
          s.seeds[itemId] = (s.seeds[itemId] ?? 0) + qty;
          messageVi = `Đã mua ${qty}x hạt ${spec.nameVi}`;
        }
        break;
      }
      case 'plant': {
        const pl = getUnlockedPlot(s, payload.plotIndex);
        if (!pl) return fail('Ô trồng không hợp lệ');
        if (!pl.potId) return fail('Cần đặt chậu trước khi trồng cây');
        if (pl.plantId) return fail('Ô này đã có cây đang trồng');
        const plantId = (payload.plantId || payload.itemId || '').trim();
        const spec = PLANT_BY_ID[plantId];
        if (!spec) return fail('Loài cây không hợp lệ');
        if ((s.seeds[plantId] ?? 0) <= 0) {
          if (spec.isHybrid && !s.discoveredPlants[plantId]) {
            return fail('Chưa có hạt giống lai này');
          }
          if (!spec.isHybrid && spec.tier >= s.unlockedTiers) {
            return fail('Cần mở khóa tầng mây tương ứng');
          }
          if (s.gold < spec.seedCost) return fail('Không đủ Vàng mua hạt');
          s.gold -= spec.seedCost;
        } else {
          s.seeds[plantId] -= 1;
        }
        const tierIdx = Math.min(NUM_TIERS - 1, Math.floor(pl.plotIndex / PLOTS_PER_TIER));
        const isStormOrRain = s.weather.id === 'rainy' || s.weather.id === 'aurora_storm';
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
        messageVi = `Đã gieo ${spec.nameVi} tại ô #${pl.plotIndex + 1}`;
        break;
      }
      case 'water': {
        const pl = getUnlockedPlot(s, payload.plotIndex);
        if (!pl) return fail('Ô trồng không hợp lệ');
        if (!pl.plantId) return fail('Ô này chưa có cây');
        if (pl.watered) return fail('Ô này đã được tưới nước');
        pl.watered = true;
        xpDelta = 4;
        addXp(s, xpDelta);
        bumpQuest(s, 'water_plots', 1);
        messageVi = `Đã tưới nước cho ô #${pl.plotIndex + 1} (+20% tốc độ lớn)`;
        break;
      }
      case 'clear_pest': {
        const pl = getUnlockedPlot(s, payload.plotIndex);
        if (!pl) return fail('Ô trồng không hợp lệ');
        if (pl.pest === 'none') return fail('Ô này không có sâu hại');
        const petBonus = activePetBonuses(s);
        let rewardGold = pl.pest === 'crow' ? 40 : 25;
        if (petBonus.pestRewardBps > 0) {
          rewardGold = Math.floor((rewardGold * (10000 + petBonus.pestRewardBps)) / 10000);
        }
        pl.pest = 'none';
        s.gold += rewardGold;
        s.starDust += 2;
        xpDelta = 12;
        addXp(s, xpDelta);
        s.stats.pestsCleared += 1;
        bumpQuest(s, 'help_or_pest', 1);
        messageVi = `Đã dọn sâu hại ô #${pl.plotIndex + 1} (+${rewardGold} Vàng, +2 Bụi Sao)`;
        break;
      }
      case 'harvest': {
        const pl = getUnlockedPlot(s, payload.plotIndex);
        if (!pl) return fail('Ô trồng không hợp lệ');
        if (!pl.plantId) return fail('Ô này chưa có cây');
        if (pl.progress < PROGRESS_MAX) return fail('Cây chưa chín để thu hoạch');
        const h = harvestPlotInternal(s, pl);
        xpDelta = h.xpDelta;
        messageVi =
          h.mutation !== 'none'
            ? `Thu hoạch đột biến ${h.mutation} ${h.plantName} (+${h.xpDelta} XP)`
            : `Thu hoạch ${h.yieldCount}x ${h.plantName} (+${h.xpDelta} XP)`;
        break;
      }
      case 'enhance_pot': {
        const pl = getUnlockedPlot(s, payload.plotIndex);
        if (!pl) return fail('Ô trồng không hợp lệ');
        if (!pl.potId) return fail('Chưa có chậu trên ô này');
        if (pl.potLevel >= MAX_POT_LEVEL) return fail('Chậu đã đạt tối đa +10');
        const potSpec = POT_BY_ID[pl.potId];
        const { goldCost, dustCost } = enhancePotCost(potSpec.tier, pl.potLevel);
        if (s.gold < goldCost || s.starDust < dustCost) {
          return fail('Không đủ Vàng hoặc Bụi Sao để cường hóa');
        }
        s.gold -= goldCost;
        s.starDust -= dustCost;
        let chance = enhanceSuccessBps(pl.potLevel, pl.potPityBps);
        const buffs = s.activeBuffs;
        if (buffs && (buffs.luckyEnhanceCharges ?? 0) > 0) {
          buffs.luckyEnhanceCharges = (buffs.luckyEnhanceCharges ?? 1) - 1;
          chance = Math.min(10000, chance + 2500);
        }
        const salt =
          (Math.imul(pl.plotIndex + 1, 7919) ^
            Math.imul(s.actionSeq + 1, 104729) ^
            Math.imul(pl.potLevel + 1, 31)) >>>
          0;
        const roll = skyHash32((s.gardenSeed ^ 0x3b2a) >>> 0, salt) % 10000;
        if (roll < chance) {
          pl.potLevel += 1;
          pl.potPityBps = 0;
          if (pl.potLevel > s.stats.peakPotLevel) s.stats.peakPotLevel = pl.potLevel;
          xpDelta = 20 + pl.potLevel * 5;
          addXp(s, xpDelta);
          messageVi = `Cường hóa ${potSpec.nameVi} lên +${pl.potLevel} thành công!`;
        } else {
          success = false;
          pl.potPityBps = Math.min(10000, pl.potPityBps + 2000);
          messageVi = `Cường hóa ${potSpec.nameVi} chưa thành công (giữ nguyên +${pl.potLevel}, bảo hiểm +20%)`;
        }
        break;
      }
      case 'inlay_gem': {
        const pl = getUnlockedPlot(s, payload.plotIndex);
        if (!pl) return fail('Ô trồng không hợp lệ');
        if (!pl.potId) return fail('Cần có chậu để khảm ngọc');
        const gemId = (payload.gemId || payload.itemId || '').trim();
        const spec = GEM_BY_ID[gemId];
        if (!spec) return fail('Ngọc nguyên tố không hợp lệ');
        if ((s.gemsBag[gemId] ?? 0) <= 0) {
          if (s.gold >= spec.costGold) {
            s.gold -= spec.costGold;
          } else if (s.gems >= spec.costGems) {
            s.gems -= spec.costGems;
          } else {
            return fail('Không đủ Vàng hoặc Ngọc');
          }
        } else {
          s.gemsBag[gemId] -= 1;
        }
        if (pl.gemId) s.gemsBag[pl.gemId] = (s.gemsBag[pl.gemId] ?? 0) + 1;
        pl.gemId = gemId;
        messageVi = `Đã khảm ${spec.nameVi} vào chậu ô #${pl.plotIndex + 1}`;
        break;
      }
      case 'start_hybrid': {
        if (s.hybridBench.activeHybridId || s.hybridBench.readyHybridId) {
          return fail('Bàn Lai Tạo đang bận hoặc có hạt giống chờ nhận');
        }
        const a = (payload.parentA || '').trim();
        const b = (payload.parentB || '').trim();
        const hybrid = HYBRID_RECIPE_BY_AB[`${a}+${b}`];
        if (!hybrid) return fail('Cặp cây này không tạo ra giống lai bí mật');
        if ((s.crops[a] ?? 0) < 1 || (s.crops[b] ?? 0) < 1 || (a === b && (s.crops[a] ?? 0) < 2)) {
          return fail('Không đủ nông sản trong kho để lai tạo');
        }
        s.crops[a] -= 1;
        s.crops[b] -= 1;
        s.hybridBench = {
          activeHybridId: hybrid.id,
          parentA: a,
          parentB: b,
          remainingSec: HYBRID_CRAFT_SEC,
        };
        messageVi = `Bắt đầu lai tạo giống bí mật ${hybrid.nameVi} (${HYBRID_CRAFT_SEC}s)`;
        break;
      }
      case 'collect_hybrid': {
        const hid = s.hybridBench.readyHybridId;
        if (!hid) return fail('Chưa có hạt giống lai hoàn thành');
        const spec = PLANT_BY_ID[hid];
        s.hybridBench = { remainingSec: 0 };
        s.seeds[hid] = (s.seeds[hid] ?? 0) + 2;
        s.discoveredPlants[hid] = true;
        s.stats.hybridsBred += 1;
        s.starDust += 6;
        xpDelta = spec.xp;
        addXp(s, xpDelta);
        addMasteryPoints(s, 45);
        messageVi = `Lai tạo thành công! Nhận 2 hạt ${spec.nameVi} và mở khóa Sổ Tay`;
        break;
      }
      case 'buy_machine': {
        const mid = (payload.machineId || payload.itemId || '').trim();
        const spec = MACHINE_BY_ID[mid];
        if (!spec) return fail('Máy chế biến không hợp lệ');
        if (!s.machines[mid]) s.machines[mid] = { machineId: mid, owned: false, remainingSec: 0 };
        if (s.machines[mid].owned) return fail('Bạn đã sở hữu máy này');
        if (s.gold < spec.cost) return fail('Không đủ Vàng mua máy');
        s.gold -= spec.cost;
        s.machines[mid].owned = true;
        xpDelta = 35;
        addXp(s, xpDelta);
        messageVi = `Đã mở khóa ${spec.nameVi}!`;
        break;
      }
      case 'start_craft': {
        const rid = (payload.recipeId || payload.itemId || '').trim();
        const pr = PRODUCT_BY_ID[rid];
        if (!pr) return fail('Công thức chế biến không hợp lệ');
        const ms = s.machines[pr.machineId];
        if (!ms || !ms.owned) return fail('Chưa sở hữu máy chế biến này');
        if (ms.activeRecipeId || ms.readyOutputId) return fail('Máy đang bận hoặc có hàng chờ nhận');
        for (const [cropId, need] of Object.entries(pr.ingredients)) {
          if ((s.crops[cropId] ?? 0) < need) return fail('Không đủ nguyên liệu chế biến');
        }
        for (const [cropId, need] of Object.entries(pr.ingredients)) {
          s.crops[cropId] -= need;
        }
        ms.activeRecipeId = pr.id;
        ms.remainingSec = pr.craftSec;
        messageVi = `Đang chế biến ${pr.nameVi} (${pr.craftSec}s)`;
        break;
      }
      case 'collect_craft': {
        const mid = (payload.machineId || payload.itemId || '').trim();
        const ms = s.machines[mid];
        if (!ms || !ms.owned) return fail('Chưa sở hữu máy chế biến này');
        if (!ms.readyOutputId) return fail('Chưa có thành phẩm sẵn sàng');
        const pr = PRODUCT_BY_ID[ms.readyOutputId];
        ms.readyOutputId = undefined;
        s.products[pr.id] = (s.products[pr.id] ?? 0) + 1;
        s.discoveredProducts[pr.id] = true;
        s.stats.productsCrafted += 1;
        s.starDust += 2;
        xpDelta = pr.xp;
        addXp(s, xpDelta);
        addMasteryPoints(s, 20);
        bumpQuest(s, 'craft_products', 1);
        messageVi = `Đã nhận thành phẩm ${pr.nameVi} (+${pr.xp} XP)`;
        break;
      }
      case 'fulfill_airship': {
        const ci = payload.crateIndex;
        if (typeof ci !== 'number' || ci < 0 || ci >= s.airship.crates.length) {
          return fail('Kiện Khinh Khí Cầu không hợp lệ');
        }
        const crate = s.airship.crates[ci];
        if (crate.fulfilled) return fail('Kiện hàng này đã được giao');
        if (crate.itemKind === 'product') {
          if ((s.products[crate.itemId] ?? 0) < crate.quantity) return fail('Không đủ đặc sản giao kiện');
          s.products[crate.itemId] -= crate.quantity;
        } else {
          if ((s.crops[crate.itemId] ?? 0) < crate.quantity) return fail('Không đủ nông sản giao kiện');
          s.crops[crate.itemId] -= crate.quantity;
        }
        const totalAirshipBps = activePetBonuses(s).airshipBonusBps + globalAirshipDecorBonus(s);
        const goldReward = Math.floor((crate.rewardGold * (10000 + totalAirshipBps)) / 10000);
        crate.fulfilled = true;
        s.gold += goldReward;
        s.starDust += crate.rewardStarDust;
        xpDelta = crate.rewardXp;
        addXp(s, crate.rewardXp);
        addMasteryPoints(s, 15);
        bumpQuest(s, 'airship_crates', 1);
        messageVi = `Đã chất kiện #${crate.crateIndex + 1} lên Khinh Khí Cầu (+${goldReward} Vàng)`;
        if (s.airship.crates.every((c) => c.fulfilled)) {
          const grandGold = Math.floor((s.airship.grandRewardGold * (10000 + totalAirshipBps)) / 10000);
          s.gold += grandGold;
          s.starDust += s.airship.grandRewardStarDust;
          s.gems += s.airship.grandRewardGems;
          addXp(s, s.airship.grandRewardXp);
          addMasteryPoints(s, 60);
          xpDelta += s.airship.grandRewardXp;
          s.stats.airshipsLaunched += 1;
          const launchedDust = s.airship.grandRewardStarDust;
          const launchedGems = s.airship.grandRewardGems;
          s.airship = generateAirshipOrder(s.gardenSeed, s.airship.orderSeq + 1, s.unlockedTiers, s.machines);
          messageVi = `Khinh Khí Cầu cất cánh! Nhận Rương Lớn +${grandGold} Vàng, +${launchedDust} Bụi Sao, +${launchedGems} Ngọc`;
        }
        break;
      }
      case 'sell_market': {
        const qty = Math.max(1, Math.floor(payload.quantity || 1));
        const itemId = (payload.itemId || '').trim();
        const kind = (payload.itemKind || '').trim().toLowerCase();
        if (kind === 'rare_crop' || itemId.includes(':') || payload.mutation) {
          let plantId = itemId;
          let mutStr = (payload.mutation || '').trim().toLowerCase();
          if (itemId.includes(':')) {
            const idx = itemId.indexOf(':');
            plantId = itemId.slice(0, idx);
            mutStr = itemId.slice(idx + 1);
          }
          const rareKey = `${plantId}:${mutStr}`;
          const spec = PLANT_BY_ID[plantId];
          if (!spec || (s.rareCrops[rareKey] ?? 0) < qty) return fail('Không đủ nông sản đột biến');
          const multBps = marketPriceMultBps(s.gardenSeed, s.marketEpoch, plantId);
          const mutBps = mutationValueMultiplierBps(mutStr as MutationTier);
          const unit = Math.max(1, Math.floor((Math.floor((spec.baseSell * mutBps) / 10000) * multBps) / 10000));
          s.rareCrops[rareKey] -= qty;
          s.gold += unit * qty;
          messageVi = `Bán ${qty}x ${spec.nameVi} đột biến trên Chợ Mây (+${unit * qty} Vàng)`;
        } else if (kind === 'product' || (!kind && PRODUCT_BY_ID[itemId])) {
          const pr = PRODUCT_BY_ID[itemId];
          if (!pr || (s.products[itemId] ?? 0) < qty) return fail('Không đủ đặc sản để bán');
          const multBps = marketPriceMultBps(s.gardenSeed, s.marketEpoch, itemId);
          const unit = Math.max(1, Math.floor((pr.baseSell * multBps) / 10000));
          s.products[itemId] -= qty;
          s.gold += unit * qty;
          messageVi = `Bán ${qty}x ${pr.nameVi} trên Chợ Mây (+${unit * qty} Vàng)`;
        } else {
          const spec = PLANT_BY_ID[itemId];
          if (!spec || (s.crops[itemId] ?? 0) < qty) return fail('Không đủ nông sản để bán');
          const multBps = marketPriceMultBps(s.gardenSeed, s.marketEpoch, itemId);
          const unit = Math.max(1, Math.floor((spec.baseSell * multBps) / 10000));
          s.crops[itemId] -= qty;
          s.gold += unit * qty;
          messageVi = `Bán ${qty}x ${spec.nameVi} trên Chợ Mây (+${unit * qty} Vàng)`;
        }
        break;
      }
      case 'unlock_pet': {
        const pid = (payload.petId || '').trim();
        const spec = PET_BY_ID[pid];
        if (!spec) return fail('Linh thú không hợp lệ');
        if (!s.pets[pid]) s.pets[pid] = { petId: pid, unlocked: false, stage: 0 };
        if (s.pets[pid].unlocked) return fail('Đã sở hữu linh thú này');
        if (s.gold < spec.unlockCost) return fail('Không đủ Vàng nhận nuôi linh thú');
        s.gold -= spec.unlockCost;
        s.pets[pid].unlocked = true;
        s.pets[pid].stage = 1;
        s.activePetId = pid;
        xpDelta = 50;
        addXp(s, xpDelta);
        messageVi = `Đã nhận nuôi linh thú ${spec.nameVi}!`;
        break;
      }
      case 'evolve_pet': {
        const pid = (payload.petId || '').trim();
        const spec = PET_BY_ID[pid];
        const ps = s.pets[pid];
        if (!spec || !ps || !ps.unlocked) return fail('Chưa mở khóa linh thú này');
        if (ps.stage >= MAX_PET_STAGE) return fail('Linh thú đã đạt cấp tối đa');
        const cost = spec.evolveCosts[ps.stage - 1];
        if (s.gold < cost) return fail('Không đủ Vàng tiến hóa linh thú');
        s.gold -= cost;
        ps.stage += 1;
        xpDelta = 75 * ps.stage;
        addXp(s, xpDelta);
        messageVi = `${spec.nameVi} tiến hóa lên Cấp ${ps.stage}!`;
        break;
      }
      case 'equip_pet': {
        const pid = (payload.petId || '').trim();
        const spec = PET_BY_ID[pid];
        const ps = s.pets[pid];
        if (!spec || !ps || !ps.unlocked) return fail('Chưa mở khóa linh thú này');
        s.activePetId = pid;
        messageVi = `Đã chọn ${spec.nameVi} canh giữ Vườn Mây`;
        break;
      }
      case 'claim_quest': {
        const q = s.dailyQuests.find((item) => item.id === (payload.questId || '').trim());
        if (!q) return fail('Nhiệm vụ không tồn tại');
        if (q.claimed) return fail('Đã nhận thưởng nhiệm vụ này');
        if (q.progress < q.target) return fail('Chưa hoàn thành nhiệm vụ');
        q.claimed = true;
        s.gold += q.rewardGold;
        s.starDust += q.rewardStarDust;
        s.gems += q.rewardGems;
        xpDelta = 40;
        addXp(s, xpDelta);
        addMasteryPoints(s, 40);
        messageVi = `Nhận thưởng nhiệm vụ: ${q.labelVi}`;
        break;
      }
      case 'claim_almanac': {
        const mid = (payload.milestoneId || '').trim();
        const spec = MILESTONE_BY_ID[mid];
        if (!spec) return fail('Mốc Sổ Tay không tồn tại');
        if (s.claimedAlmanacMilestones[mid] || s.achievementsClaimed?.[mid]) {
          return fail('Đã nhận mốc Sổ Tay này');
        }
        let count = 0;
        if (spec.kind === 'plants') count = Object.values(s.discoveredPlants).filter(Boolean).length;
        else if (spec.kind === 'hybrids') {
          count = Object.entries(s.discoveredPlants).filter(([id, ok]) => ok && PLANT_BY_ID[id]?.isHybrid).length;
        } else if (spec.kind === 'products') count = Object.values(s.discoveredProducts).filter(Boolean).length;
        else count = Object.values(s.discoveredMutations).filter(Boolean).length;
        if (count < spec.target) return fail('Chưa đạt số lượng Sổ Tay yêu cầu');
        s.claimedAlmanacMilestones[mid] = true;
        if (!s.achievementsClaimed) s.achievementsClaimed = {};
        s.achievementsClaimed[mid] = true;
        s.gold += spec.rewardGold;
        s.starDust += spec.rewardStarDust;
        s.gems += spec.rewardGems;
        xpDelta = spec.rewardXp;
        addXp(s, xpDelta);
        addMasteryPoints(s, 50);
        messageVi = `Hoàn thành mốc Sổ Tay: ${spec.labelVi}!`;
        break;
      }
      default:
        return fail('Hành động Vườn Mây không hợp lệ');
    }
  }

  s.actionSeq += 1;
  recordActionId(s, actId);
  enforceGardenInvariants(s);
  s.prosperityScore = computeProsperityScore(s);

  const goldDelta = s.gold - goldBefore;
  if (goldDelta > 0) s.stats.totalGoldEarned += goldDelta;

  return {
    ok: true,
    result: {
      actionType: actType,
      messageVi,
      goldDelta,
      starDustDelta: s.starDust - dustBefore,
      gemsDelta: s.gems - gemsBefore,
      xpDelta,
      ...(affectedPlots ? { affectedPlots } : {}),
      success,
    },
  };
}
