import {
  ACHIEVEMENT_CATALOG,
  DECOR_BY_ID,
  MACHINE_CATALOG,
  MARKET_INDEX_BY_ID,
  MARKET_ITEM_ORDER,
  mutationValueMultiplierBps,
  PET_BY_ID,
  PET_CATALOG,
  PLANT_BY_ID,
  TIER_CATALOG,
  VISITOR_CATALOG,
  WEATHER_CATALOG,
  xpForNextLevel,
} from '@/lib/minigame/skygarden/catalog';
import {
  type AchievementSpec,
  type AirshipCrate,
  type DailyQuestState,
  DECORS_PER_TIER,
  type GardenActiveBuffs,
  type GardenCampaignProgress,
  type GardenPassState,
  type GardenStreakState,
  isValidSkyGardenMode,
  LEGACY_TOTAL_PLOTS,
  type MachineState,
  MARKET_EPOCH_SEC,
  MAX_POT_LEVEL,
  type MutationTier,
  NUM_TIERS,
  OFFLINE_SUMMARY_MIN_SEC,
  type OfflineCatchupSummary,
  type PestType,
  type PetState,
  PLOTS_PER_TIER,
  type PlotState,
  PROGRESS_MAX,
  SCHEMA_VERSION,
  type SkyGardenMode,
  type SkyGardenState,
  STARTING_GEMS,
  STARTING_GOLD,
  STARTING_STAR_DUST,
  TOTAL_PLOTS,
  VISITOR_EPOCH_SEC,
  type VisitorSpec,
  WEATHER_CYCLE_SEC,
  type WeatherID,
} from '@/lib/minigame/skygarden/types';

export interface FloorBuffSummary {
  speedBps: number;
  mutBps: number;
  goldBonusBps: number;
  xpBonusBps: number;
  pestDefBps: number;
  stealDefBps: number;
  airshipBonusBps: number;
  bonusDustHarvest: number;
  waterBonusBps: number;
  autoWaterOnStorm: boolean;
}

export interface ActiveVisitorInfo {
  epoch: number;
  visitor: VisitorSpec;
  endsAtSec: number;
}

/** Bit-exact 32-bit hash identical to Go `skygarden.SkyHash32`. */
export function hashSky32(seed: number, salt: number): number {
  let x = ((seed >>> 0) ^ (salt >>> 0)) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
}

export function defaultDailyQuestsV2(): DailyQuestState[] {
  return [
    { id: 'harvest_crops', labelVi: 'Thu hoạch 6 cây trên mây', progress: 0, target: 6, rewardGold: 220, rewardStarDust: 6, rewardGems: 2, claimed: false },
    { id: 'water_plots', labelVi: 'Tưới nước 6 lượt', progress: 0, target: 6, rewardGold: 160, rewardStarDust: 5, rewardGems: 1, claimed: false },
    { id: 'craft_products', labelVi: 'Chế biến 2 đặc sản mây', progress: 0, target: 2, rewardGold: 320, rewardStarDust: 8, rewardGems: 3, claimed: false },
    { id: 'airship_crates', labelVi: 'Giao 3 kiện Khinh Khí Cầu', progress: 0, target: 3, rewardGold: 450, rewardStarDust: 12, rewardGems: 4, claimed: false },
    { id: 'help_or_pest', labelVi: 'Dọn sâu hoặc thăm hàng xóm 3 lần', progress: 0, target: 3, rewardGold: 280, rewardStarDust: 8, rewardGems: 2, claimed: false },
    { id: 'campaign_stage', labelVi: 'Hoàn thành 1 ải Hành Trình Mây', progress: 0, target: 1, rewardGold: 400, rewardStarDust: 10, rewardGems: 3, claimed: false },
  ];
}

export function defaultFloorDecors(): Record<number, Array<string | null>> {
  const out: Record<number, Array<string | null>> = {};
  for (let t = 0; t < NUM_TIERS; t += 1) {
    out[t] = Array.from({ length: DECORS_PER_TIER }, () => null);
  }
  return out;
}

export function emptyPlot(plotIndex: number): PlotState {
  return {
    plotIndex,
    potLevel: 0,
    potPityBps: 0,
    plantSeq: 0,
    progress: 0,
    progressRem: 0,
    watered: false,
    mutation: 'none',
    pest: 'none',
    stealLocked: false,
    stolenCount: 0,
  };
}

/** Deterministic 2 Hot Deal indices (180% value) per 300s market epoch, bit-exact with Go. */
export function marketHotDealIndices(
  gardenSeed: number,
  marketEpoch: number,
): readonly [number, number] {
  const count = MARKET_ITEM_ORDER.length;
  if (count <= 1) return [0, 0];
  const baseSeed = (gardenSeed ^ 0x77c3) >>> 0;
  const idx1 = hashSky32(baseSeed, marketEpoch >>> 0) % count;
  const salt2 = ((Math.imul(marketEpoch | 0, 37) >>> 0) + 1) >>> 0;
  let idx2 = hashSky32(baseSeed, salt2) % count;
  if (idx2 === idx1) {
    idx2 = (idx2 + 1) % count;
  }
  return [idx1, idx2];
}

export function marketHotDealsAt(gardenSeed: number, tsSec: number): readonly [string, string] {
  const epoch = Math.floor(tsSec / MARKET_EPOCH_SEC);
  const [i1, i2] = marketHotDealIndices(gardenSeed, epoch);
  return [MARKET_ITEM_ORDER[i1], MARKET_ITEM_ORDER[i2]];
}

export function isMarketHotDeal(
  gardenSeed: number,
  marketEpoch: number,
  itemId: string,
): boolean {
  const itemIdx = MARKET_INDEX_BY_ID[itemId];
  if (itemIdx === undefined) return false;
  const [h1, h2] = marketHotDealIndices(gardenSeed, marketEpoch);
  return itemIdx === h1 || itemIdx === h2;
}

/** Bit-exact with Go `ActiveVisitorAt` (seed ^ 0x44b9, 1800s epoch). */
export function activeVisitorAt(
  gardenSeed: number,
  nowSec: number,
): ActiveVisitorInfo {
  const epoch = Math.floor(nowSec / VISITOR_EPOCH_SEC);
  const idx =
    hashSky32((gardenSeed ^ 0x44b9) >>> 0, epoch >>> 0) % VISITOR_CATALOG.length;
  return {
    epoch,
    visitor: VISITOR_CATALOG[idx],
    endsAtSec: (epoch + 1) * VISITOR_EPOCH_SEC,
  };
}

export function computeFloorBuffs(
  s: SkyGardenState,
  tierIndex: number,
): FloorBuffSummary {
  const tierSpec = TIER_CATALOG[tierIndex] ?? TIER_CATALOG[0];
  const out: FloorBuffSummary = {
    speedBps: tierSpec.speedBps,
    mutBps: tierSpec.mutBps,
    goldBonusBps: tierSpec.goldBonusBps,
    xpBonusBps: tierSpec.xpBonusBps,
    pestDefBps: tierSpec.pestDefBps,
    stealDefBps: 0,
    airshipBonusBps: 0,
    bonusDustHarvest: tierSpec.bonusDustHarvest,
    waterBonusBps: 0,
    autoWaterOnStorm: tierSpec.autoWaterOnStorm,
  };
  const floorMap = s.floorDecors;
  if (!floorMap) return out;

  for (const [floorKey, slots] of Object.entries(floorMap)) {
    const floorIdx = Number(floorKey);
    if (!Array.isArray(slots)) continue;
    for (const id of slots) {
      if (!id) continue;
      const spec = DECOR_BY_ID[id];
      if (!spec) continue;
      if (spec.scope === 'global' || floorIdx === tierIndex) {
        out.speedBps += spec.speedBps;
        out.waterBonusBps += spec.waterBonusBps;
        out.goldBonusBps += spec.goldBonusBps;
        out.xpBonusBps += spec.xpBonusBps;
        out.mutBps += spec.mutBps;
        out.pestDefBps += spec.pestDefBps;
        out.stealDefBps += spec.stealDefBps;
        out.bonusDustHarvest += spec.bonusDustHarvest;
        out.airshipBonusBps += spec.airshipBonusBps;
      }
    }
  }
  return out;
}

export function globalAirshipDecorBonus(s: SkyGardenState): number {
  let total = 0;
  for (const slots of Object.values(s.floorDecors ?? {})) {
    if (!Array.isArray(slots)) continue;
    for (const id of slots) {
      if (!id) continue;
      const spec = DECOR_BY_ID[id];
      if (spec && spec.scope === 'global') {
        total += spec.airshipBonusBps;
      }
    }
  }
  return total;
}

export function totalCampaignStars(s: SkyGardenState): number {
  const map = s.campaign?.starsByStage;
  if (!map) return 0;
  let total = 0;
  for (const v of Object.values(map)) {
    if (Number.isFinite(v) && v > 0) total += Math.min(3, Math.floor(v));
  }
  return total;
}

export function countCompletedDailyQuests(s: SkyGardenState): number {
  return s.dailyQuests.filter((q) => q.progress >= q.target || q.claimed).length;
}

export function countOwnedDecors(s: SkyGardenState): number {
  const owned = new Set<string>();
  for (const [id, cnt] of Object.entries(s.decorsBag ?? {})) {
    if (cnt > 0) owned.add(id);
  }
  for (const slots of Object.values(s.floorDecors ?? {})) {
    for (const id of slots) {
      if (id) owned.add(id);
    }
  }
  return owned.size;
}

export function achievementProgress(
  s: SkyGardenState,
  spec: AchievementSpec,
): number {
  switch (spec.kind) {
    case 'plants':
      return Object.values(s.discoveredPlants).filter(Boolean).length;
    case 'hybrids':
      return Object.entries(s.discoveredPlants).filter(
        ([id, ok]) => ok && PLANT_BY_ID[id]?.isHybrid,
      ).length;
    case 'products':
      return Object.values(s.discoveredProducts).filter(Boolean).length;
    case 'mutations':
      return Object.values(s.discoveredMutations).filter(Boolean).length;
    case 'harvests':
      return s.stats.totalHarvests;
    case 'peak_pot':
      return s.stats.peakPotLevel;
    case 'airships':
      return s.stats.airshipsLaunched;
    case 'campaign_stars':
      return totalCampaignStars(s);
    case 'neighbors':
      return s.stats.neighborsHelped;
  }
}

export function computeOfflineSummary(
  before: SkyGardenState,
  after: SkyGardenState,
  elapsedSec: number,
): OfflineCatchupSummary | null {
  const safeElapsed = Math.floor(elapsedSec);
  if (safeElapsed < OFFLINE_SUMMARY_MIN_SEC) return null;

  const limit = Math.min(after.plots.length, after.unlockedTiers * PLOTS_PER_TIER);
  let newlyRipenedPlots = 0;
  let pestsSpawned = 0;
  let estimatedGoldValue = 0;
  const ripePlotIndices: number[] = [];

  for (let i = 0; i < limit; i += 1) {
    const bPl = before.plots[i];
    const aPl = after.plots[i];
    if (!aPl) continue;
    if (aPl.plantId && aPl.progress >= PROGRESS_MAX) {
      ripePlotIndices.push(i);
      if (!bPl || bPl.progress < PROGRESS_MAX) {
        newlyRipenedPlots += 1;
      }
      const spec = PLANT_BY_ID[aPl.plantId];
      if (spec) {
        const mult = mutationValueMultiplierBps(aPl.mutation);
        estimatedGoldValue += Math.floor((spec.baseSell * mult) / 10000);
      }
    }
    if (aPl.pest !== 'none' && (!bPl || bPl.pest === 'none')) {
      pestsSpawned += 1;
    }
  }

  let readyCrafts = 0;
  for (const ms of Object.values(after.machines)) {
    if (ms?.owned && ms.readyOutputId) readyCrafts += 1;
  }

  const petState = after.pets[after.activePetId];
  const petSpec = PET_BY_ID[after.activePetId];
  const petDef =
    petSpec && petState?.unlocked && petState.stage >= 1
      ? petSpec.pestDefBps[Math.min(2, petState.stage - 1)]
      : 0;
  const cycles = Math.max(1, Math.floor(safeElapsed / WEATHER_CYCLE_SEC));
  const pestsBlockedEstimate =
    petDef > 0 ? Math.min(12, Math.max(1, Math.floor((cycles * petDef) / 30000))) : 0;

  return {
    elapsedSec: safeElapsed,
    newlyRipenedPlots,
    readyCrafts,
    readyHybrid: Boolean(after.hybridBench.readyHybridId),
    pestsSpawned,
    pestsBlockedEstimate,
    estimatedGoldValue,
    ripePlotIndices,
  };
}

function asRec(val: unknown): Record<string, unknown> | null {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}
function asStr(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val : fallback;
}
function asNum(val: unknown, fallback = 0): number {
  const n = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function cleanIntMap(raw: unknown): Record<string, number> {
  const r = asRec(raw);
  if (!r) return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(r)) {
    const n = Math.floor(asNum(v, 0));
    if (n > 0) out[k] = n;
  }
  return out;
}

function cleanBoolMap(raw: unknown): Record<string, boolean> {
  const r = asRec(raw);
  if (!r) return {};
  const out: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(r)) {
    if (v) out[k] = true;
  }
  return out;
}

function cleanNumBoolMap(raw: unknown): Record<number, boolean> {
  const r = asRec(raw);
  if (!r) return {};
  const out: Record<number, boolean> = {};
  for (const [k, v] of Object.entries(r)) {
    const idx = Math.floor(Number(k));
    if (Number.isFinite(idx) && v) out[idx] = true;
  }
  return out;
}

function normMutation(raw: unknown): MutationTier {
  if (raw === 'golden' || raw === 'crystal' || raw === 'nebula' || raw === 'prism') {
    return raw;
  }
  return 'none';
}

function normPest(raw: unknown): PestType {
  return raw === 'bug' || raw === 'crow' ? raw : 'none';
}

/**
 * Seamlessly migrates legacy v1 (48-plot) or partial v2 JSON into a complete 80-plot v2 SkyGardenState.
 * Never wipes an existing 48-plot player garden!
 */
export function hydrateGardenState(raw: unknown): SkyGardenState | null {
  const outer = asRec(raw);
  if (!outer) return null;
  const r = asRec(outer.garden) ?? outer;
  const rawPlots = Array.isArray(r.plots) ? r.plots : null;
  if (!rawPlots || rawPlots.length < LEGACY_TOTAL_PLOTS || rawPlots.length > TOTAL_PLOTS) {
    return null;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const ownerId = asStr(r.ownerId ?? r.owner_id, 'player');
  const ownerName = asStr(r.ownerName ?? r.owner_name, 'Nông Dân Mây');
  const mode: SkyGardenMode = isValidSkyGardenMode(r.mode) ? r.mode : 'zen_garden';
  const gardenSeed = (asNum(r.gardenSeed ?? r.garden_seed, 0) >>> 0) || 0x5c7a91d3;
  const lastTickSec = Math.floor(asNum(r.lastTickSec ?? r.last_tick_sec, nowSec));
  const level = Math.max(1, Math.floor(asNum(r.level, 1)));

  const plots: PlotState[] = Array.from({ length: TOTAL_PLOTS }, (_, idx) => {
    const p = asRec(rawPlots[idx]);
    if (!p) return emptyPlot(idx);
    const plot: PlotState = {
      plotIndex: idx,
      potId: asStr(p.potId ?? p.pot_id) || undefined,
      potLevel: Math.max(0, Math.min(MAX_POT_LEVEL, Math.floor(asNum(p.potLevel ?? p.pot_level, 0)))),
      potPityBps: Math.max(0, Math.floor(asNum(p.potPityBps ?? p.pot_pity_bps, 0))),
      gemId: asStr(p.gemId ?? p.gem_id) || undefined,
      plantId: asStr(p.plantId ?? p.plant_id) || undefined,
      plantSeq: Math.max(0, Math.floor(asNum(p.plantSeq ?? p.plant_seq, 0))),
      progress: Math.max(0, Math.min(PROGRESS_MAX, Math.floor(asNum(p.progress, 0)))),
      progressRem: Math.max(0, Math.floor(asNum(p.progressRem ?? p.progress_rem, 0))),
      watered: Boolean(p.watered),
      mutation: normMutation(p.mutation),
      pest: normPest(p.pest),
      stealLocked: Boolean(p.stealLocked ?? p.steal_locked),
      stolenCount: Math.max(0, Math.floor(asNum(p.stolenCount ?? p.stolen_count, 0))),
    };
    if (p.boostFert ?? p.boost_fert) plot.boostFert = true;
    if (p.boostMut ?? p.boost_mut) plot.boostMut = true;
    return plot;
  });

  const rawMachines = asRec(r.machines) ?? {};
  const machines: Record<string, MachineState> = {};
  for (const mSpec of MACHINE_CATALOG) {
    const m = asRec(rawMachines[mSpec.id]);
    machines[mSpec.id] = {
      machineId: mSpec.id,
      owned: Boolean(m?.owned),
      activeRecipeId: asStr(m?.activeRecipeId ?? m?.active_recipe_id) || undefined,
      remainingSec: Math.max(0, Math.floor(asNum(m?.remainingSec ?? m?.remaining_sec, 0))),
      readyOutputId: asStr(m?.readyOutputId ?? m?.ready_output_id) || undefined,
    };
  }

  const rawPets = asRec(r.pets) ?? {};
  const activePetId = asStr(r.activePetId ?? r.active_pet_id, 'cloud_puppy');
  const pets: Record<string, PetState> = {};
  for (const pSpec of PET_CATALOG) {
    const ps = asRec(rawPets[pSpec.id]);
    pets[pSpec.id] = {
      petId: pSpec.id,
      unlocked: ps ? Boolean(ps.unlocked) : pSpec.id === 'cloud_puppy' && activePetId === 'cloud_puppy',
      stage: ps ? Math.floor(asNum(ps.stage, 0)) : pSpec.id === 'cloud_puppy' && activePetId === 'cloud_puppy' ? 1 : 0,
    };
  }

  const weatherRec = asRec(r.weather);
  const wId = asStr(weatherRec?.id, 'sunny') as WeatherID;
  const weather = WEATHER_CATALOG[wId] ?? WEATHER_CATALOG.sunny;

  const hb = asRec(r.hybridBench ?? r.hybrid_bench);
  const air = asRec(r.airship);
  const rawCrates = Array.isArray(air?.crates) ? air.crates : [];
  const crates: AirshipCrate[] = rawCrates.map((item, idx) => {
    const c = asRec(item) ?? {};
    return {
      crateIndex: Math.floor(asNum(c.crateIndex ?? c.crate_index, idx)),
      itemId: asStr(c.itemId ?? c.item_id, 'sunflower'),
      itemKind: asStr(c.itemKind ?? c.item_kind) === 'product' ? 'product' : 'crop',
      quantity: Math.max(1, Math.floor(asNum(c.quantity, 1))),
      rewardGold: Math.floor(asNum(c.rewardGold ?? c.reward_gold, 60)),
      rewardXp: Math.floor(asNum(c.rewardXp ?? c.reward_xp, 20)),
      rewardStarDust: Math.floor(asNum(c.rewardStarDust ?? c.reward_star_dust, 3)),
      fulfilled: Boolean(c.fulfilled),
    };
  });

  const rawQuests = Array.isArray(r.dailyQuests ?? r.daily_quests)
    ? ((r.dailyQuests ?? r.daily_quests) as unknown[])
    : [];
  const existingQuestById = new Map<string, Record<string, unknown>>();
  for (const item of rawQuests) {
    const q = asRec(item);
    const id = asStr(q?.id);
    if (q && id) existingQuestById.set(id, q);
  }
  const dailyQuests: DailyQuestState[] = defaultDailyQuestsV2().map((def) => {
    const prev = existingQuestById.get(def.id);
    if (!prev) return def;
    return {
      ...def,
      progress: Math.max(0, Math.min(def.target, Math.floor(asNum(prev.progress, 0)))),
      claimed: Boolean(prev.claimed),
    };
  });

  const floorDecors = defaultFloorDecors();
  const rawFloorDecors = asRec(r.floorDecors ?? r.floor_decors);
  if (rawFloorDecors) {
    for (let t = 0; t < NUM_TIERS; t += 1) {
      const arr = rawFloorDecors[String(t)];
      if (Array.isArray(arr)) {
        floorDecors[t] = Array.from({ length: DECORS_PER_TIER }, (_, slotIdx) => {
          const id = typeof arr[slotIdx] === 'string' ? arr[slotIdx].trim() : '';
          return id && DECOR_BY_ID[id] ? id : null;
        });
      }
    }
  }

  const rawBuffs = asRec(r.activeBuffs ?? r.active_buffs);
  const overrideId = asStr(rawBuffs?.weatherOverrideId ?? rawBuffs?.weather_override_id) as WeatherID;
  const activeBuffs: GardenActiveBuffs = {
    pestWardUntilSec: Math.floor(asNum(rawBuffs?.pestWardUntilSec ?? rawBuffs?.pest_ward_until_sec, 0)) || undefined,
    weatherOverrideId: WEATHER_CATALOG[overrideId] ? overrideId : undefined,
    weatherOverrideUntilSec: Math.floor(asNum(rawBuffs?.weatherOverrideUntilSec ?? rawBuffs?.weather_override_until_sec, 0)) || undefined,
    luckyEnhanceCharges: Math.max(0, Math.floor(asNum(rawBuffs?.luckyEnhanceCharges ?? rawBuffs?.lucky_enhance_charges, 0))) || undefined,
  };

  const rawCamp = asRec(r.campaign);
  const campaign: GardenCampaignProgress = {
    starsByStage: cleanIntMap(rawCamp?.starsByStage ?? rawCamp?.stars_by_stage),
    bestScoreByStage: cleanIntMap(rawCamp?.bestScoreByStage ?? rawCamp?.best_score_by_stage),
    claimedChapterChests: cleanBoolMap(rawCamp?.claimedChapterChests ?? rawCamp?.claimed_chapter_chests),
  };

  const rawStreak = asRec(r.streak);
  const streak: GardenStreakState = {
    day: Math.max(0, Math.min(7, Math.floor(asNum(rawStreak?.day, 0)))),
    lastClaimDayKey: Math.floor(asNum(rawStreak?.lastClaimDayKey ?? rawStreak?.last_claim_day_key, 0)),
  };

  const rawPass = asRec(r.gardenPass ?? r.garden_pass);
  const gardenPass: GardenPassState = {
    points: Math.max(0, Math.floor(asNum(rawPass?.points, 0))),
    claimedTiers: cleanNumBoolMap(rawPass?.claimedTiers ?? rawPass?.claimed_tiers),
  };

  const claimedAlmanac = cleanBoolMap(
    r.claimedAlmanacMilestones ?? r.claimed_almanac_milestones,
  );
  const achievementsClaimed = cleanBoolMap(
    r.achievementsClaimed ?? r.achievements_claimed,
  );
  for (const [k, v] of Object.entries(claimedAlmanac)) {
    if (v) achievementsClaimed[k] = true;
  }
  for (const ach of ACHIEVEMENT_CATALOG.slice(0, 8)) {
    if (achievementsClaimed[ach.id]) claimedAlmanac[ach.id] = true;
  }

  const statsRec = asRec(r.stats) ?? {};
  const hydrated: SkyGardenState = {
    schemaVersion: SCHEMA_VERSION,
    ownerId,
    ownerName,
    mode,
    gardenSeed,
    timeScale: Math.max(1, Math.floor(asNum(r.timeScale ?? r.time_scale, 1))),
    lastTickSec,
    actionSeq: Math.max(0, Math.floor(asNum(r.actionSeq ?? r.action_seq, 0))),
    plantCounter: Math.max(0, Math.floor(asNum(r.plantCounter ?? r.plant_counter, 2))),
    weather,
    marketEpoch: Math.floor(asNum(r.marketEpoch ?? r.market_epoch, Math.floor(lastTickSec / MARKET_EPOCH_SEC))),
    gold: Math.max(0, Math.floor(asNum(r.gold, STARTING_GOLD))),
    starDust: Math.max(0, Math.floor(asNum(r.starDust ?? r.star_dust, STARTING_STAR_DUST))),
    gems: Math.max(0, Math.floor(asNum(r.gems, STARTING_GEMS))),
    level,
    xp: Math.max(0, Math.floor(asNum(r.xp, 0))),
    nextLevelXp: Math.floor(asNum(r.nextLevelXp ?? r.next_level_xp, xpForNextLevel(level))),
    unlockedTiers: Math.max(1, Math.min(NUM_TIERS, Math.floor(asNum(r.unlockedTiers ?? r.unlocked_tiers, 1)))),
    plots,
    seeds: cleanIntMap(r.seeds),
    crops: cleanIntMap(r.crops),
    rareCrops: cleanIntMap(r.rareCrops ?? r.rare_crops),
    sparePots: cleanIntMap(r.sparePots ?? r.spare_pots),
    gemsBag: cleanIntMap(r.gemsBag ?? r.gems_bag),
    products: cleanIntMap(r.products),
    machines,
    hybridBench: {
      activeHybridId: asStr(hb?.activeHybridId ?? hb?.active_hybrid_id) || undefined,
      parentA: asStr(hb?.parentA ?? hb?.parent_a) || undefined,
      parentB: asStr(hb?.parentB ?? hb?.parent_b) || undefined,
      remainingSec: Math.max(0, Math.floor(asNum(hb?.remainingSec ?? hb?.remaining_sec, 0))),
      readyHybridId: asStr(hb?.readyHybridId ?? hb?.ready_hybrid_id) || undefined,
    },
    airship: {
      orderSeq: Math.max(1, Math.floor(asNum(air?.orderSeq ?? air?.order_seq, 1))),
      crates,
      grandRewardGold: Math.floor(asNum(air?.grandRewardGold ?? air?.grand_reward_gold, 260)),
      grandRewardStarDust: Math.floor(asNum(air?.grandRewardStarDust ?? air?.grand_reward_star_dust, 10)),
      grandRewardGems: Math.floor(asNum(air?.grandRewardGems ?? air?.grand_reward_gems, 3)),
      grandRewardXp: Math.floor(asNum(air?.grandRewardXp ?? air?.grand_reward_xp, 80)),
    },
    pets,
    activePetId,
    discoveredPlants: cleanBoolMap(r.discoveredPlants ?? r.discovered_plants),
    discoveredMutations: cleanBoolMap(r.discoveredMutations ?? r.discovered_mutations),
    discoveredProducts: cleanBoolMap(r.discoveredProducts ?? r.discovered_products),
    claimedAlmanacMilestones: claimedAlmanac,
    dailyDayKey: Math.floor(asNum(r.dailyDayKey ?? r.daily_day_key, Math.floor(lastTickSec / 86400))),
    dailyQuests,
    stats: {
      totalHarvests: Math.max(0, Math.floor(asNum(statsRec.totalHarvests ?? statsRec.total_harvests, 0))),
      rareHarvests: Math.max(0, Math.floor(asNum(statsRec.rareHarvests ?? statsRec.rare_harvests, 0))),
      hybridsBred: Math.max(0, Math.floor(asNum(statsRec.hybridsBred ?? statsRec.hybrids_bred, 0))),
      productsCrafted: Math.max(0, Math.floor(asNum(statsRec.productsCrafted ?? statsRec.products_crafted, 0))),
      airshipsLaunched: Math.max(0, Math.floor(asNum(statsRec.airshipsLaunched ?? statsRec.airships_launched, 0))),
      pestsCleared: Math.max(0, Math.floor(asNum(statsRec.pestsCleared ?? statsRec.pests_cleared, 0))),
      neighborsHelped: Math.max(0, Math.floor(asNum(statsRec.neighborsHelped ?? statsRec.neighbors_helped, 0))),
      stealsSucceeded: Math.max(0, Math.floor(asNum(statsRec.stealsSucceeded ?? statsRec.steals_succeeded, 0))),
      peakPotLevel: Math.max(0, Math.floor(asNum(statsRec.peakPotLevel ?? statsRec.peak_pot_level, 0))),
      totalGoldEarned: Math.max(0, Math.floor(asNum(statsRec.totalGoldEarned ?? statsRec.total_gold_earned, 0))),
    },
    prosperityScore: 0,
    appliedActionIds: Array.isArray(r.appliedActionIds)
      ? r.appliedActionIds.filter((x): x is string => typeof x === 'string')
      : [],
    decorsBag: cleanIntMap(r.decorsBag ?? r.decors_bag),
    floorDecors,
    boostersBag: cleanIntMap(r.boostersBag ?? r.boosters_bag),
    activeBuffs,
    campaign,
    streak,
    gardenPass,
    achievementsClaimed,
    dailyChestsClaimed: cleanBoolMap(r.dailyChestsClaimed ?? r.daily_chests_claimed),
    visitorClaims: cleanBoolMap(r.visitorClaims ?? r.visitor_claims),
  };

  let totalPotLvls = 0;
  for (const pl of hydrated.plots) {
    if (pl.potId) totalPotLvls += pl.potLevel;
  }
  const machinesOwned = Object.values(hydrated.machines).filter((m) => m?.owned).length;
  let petStages = 0;
  for (const ps of Object.values(hydrated.pets)) {
    if (ps?.unlocked) petStages += ps.stage;
  }
  const hybridsFound = Object.entries(hydrated.discoveredPlants).filter(
    ([id, ok]) => ok && PLANT_BY_ID[id]?.isHybrid,
  ).length;
  const almanacTotal =
    Object.values(hydrated.discoveredPlants).filter(Boolean).length +
    Object.values(hydrated.discoveredMutations).filter(Boolean).length +
    Object.values(hydrated.discoveredProducts).filter(Boolean).length;
  hydrated.prosperityScore = Math.max(
    0,
    Math.floor(hydrated.gold / 10) +
      hydrated.level * 250 +
      hydrated.unlockedTiers * 400 +
      totalPotLvls * 120 +
      hydrated.stats.totalHarvests * 15 +
      hydrated.stats.rareHarvests * 90 +
      hybridsFound * 350 +
      machinesOwned * 300 +
      hydrated.stats.productsCrafted * 45 +
      hydrated.stats.airshipsLaunched * 500 +
      petStages * 200 +
      almanacTotal * 80,
  );
  return hydrated;
}
