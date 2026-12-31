import {
  GEM_BY_ID,
  MACHINE_CATALOG,
  MARKET_INDEX_BY_ID,
  MARKET_ITEM_ORDER,
  PET_BY_ID,
  PET_CATALOG,
  PLANT_BY_ID,
  PLANT_CATALOG,
  POT_BY_ID,
  PRODUCT_CATALOG,
  WEATHER_CATALOG,
  xpForNextLevel,
} from '@/lib/minigame/skygarden/catalog';
import {
  achievementProgress,
  activeVisitorAt,
  computeFloorBuffs,
  computeOfflineSummary,
  countCompletedDailyQuests,
  countOwnedDecors,
  defaultDailyQuestsV2,
  defaultFloorDecors,
  emptyPlot,
  globalAirshipDecorBonus,
  hashSky32,
  hydrateGardenState,
  isMarketHotDeal,
  marketHotDealIndices,
  marketHotDealsAt,
  totalCampaignStars,
} from '@/lib/minigame/skygarden/hydrate';
import {
  type AirshipCrate,
  type AirshipOrder,
  type GardenActionPayload,
  type MachineState,
  type PetState,
  type PlantSpec,
  type PlotState,
  type SkyGardenMode,
  type SkyGardenState,
  type WeatherSpec,
  BUG_PENALTY_BPS,
  CROW_PENALTY_BPS,
  FESTIVAL_TIME_SCALE,
  isValidSkyGardenMode,
  MARKET_EPOCH_SEC,
  MARKET_HOT_DEAL_MULT_BPS,
  MARKET_MAX_MULT_BPS,
  MARKET_MIN_MULT_BPS,
  MAX_ACTION_LOG,
  MAX_POT_LEVEL,
  MIN_EFF_SPEED_BPS,
  NUM_TIERS,
  PLOTS_PER_TIER,
  PROGRESS_MAX,
  SCHEMA_VERSION,
  STARTING_GEMS,
  STARTING_GOLD,
  STARTING_STAR_DUST,
  TOTAL_PLOTS,
  WATERED_SPEED_BPS,
  WEATHER_CYCLE_SEC,
} from '@/lib/minigame/skygarden/types';

export {
  achievementProgress,
  activeVisitorAt,
  computeFloorBuffs,
  computeOfflineSummary,
  countCompletedDailyQuests,
  countOwnedDecors,
  globalAirshipDecorBonus,
  hydrateGardenState,
  isMarketHotDeal,
  marketHotDealIndices,
  marketHotDealsAt,
  totalCampaignStars,
};

const OFFLINE_GARDEN_STORAGE_KEY = 'cnc_mg_skygarden_zen_v1';

/** Bit-exact 32-bit hash identical to Go `skygarden.SkyHash32`. */
export function skyHash32(seed: number, salt: number): number {
  return hashSky32(seed, salt);
}

export function floorDiv(a: number, b: number): number {
  return Math.floor(a / b);
}

/** Deterministic 6-weather cycle at unix timestamp `tsSec`, bit-exact with Go `WeatherAt`. */
export function weatherAt(gardenSeed: number, tsSec: number): WeatherSpec {
  const epoch = floorDiv(tsSec, WEATHER_CYCLE_SEC);
  const salt = Math.imul(epoch | 0, 0x9e3779b1) >>> 0;
  const roll = skyHash32(gardenSeed, salt) % 100;
  if (roll < 34) return WEATHER_CATALOG.sunny;
  if (roll < 59) return WEATHER_CATALOG.rainy;
  if (roll < 74) return WEATHER_CATALOG.sakura_breeze;
  if (roll < 86) return WEATHER_CATALOG.crystal_mist;
  if (roll < 94) return WEATHER_CATALOG.meteor_shower;
  return WEATHER_CATALOG.aurora_storm;
}

export function effectiveWeatherAt(s: SkyGardenState, tsSec: number): WeatherSpec {
  const buffs = s.activeBuffs;
  if (
    buffs?.weatherOverrideId &&
    tsSec < (buffs.weatherOverrideUntilSec ?? 0) &&
    WEATHER_CATALOG[buffs.weatherOverrideId]
  ) {
    return WEATHER_CATALOG[buffs.weatherOverrideId];
  }
  return weatherAt(s.gardenSeed, tsSec);
}

/** Deterministic market multiplier in [7000..15500] bps or 18000 bps for Hot Deals. */
export function marketPriceMultBps(
  gardenSeed: number,
  marketEpoch: number,
  itemId: string,
): number {
  const itemIdx = MARKET_INDEX_BY_ID[itemId];
  if (itemIdx === undefined) return 10000;
  const [h1, h2] = marketHotDealIndices(gardenSeed, marketEpoch);
  if (itemIdx === h1 || itemIdx === h2) {
    return MARKET_HOT_DEAL_MULT_BPS;
  }
  const salt = ((Math.imul(marketEpoch | 0, 131) >>> 0) + (itemIdx >>> 0)) >>> 0;
  const h = skyHash32((gardenSeed ^ 0x51a7) >>> 0, salt);
  return (
    MARKET_MIN_MULT_BPS +
    (h % (MARKET_MAX_MULT_BPS - MARKET_MIN_MULT_BPS + 1))
  );
}

export function marketPricesAt(
  gardenSeed: number,
  tsSec: number,
): Record<string, number> {
  const epoch = floorDiv(tsSec, MARKET_EPOCH_SEC);
  const out: Record<string, number> = {};
  for (const id of MARKET_ITEM_ORDER) {
    out[id] = marketPriceMultBps(gardenSeed, epoch, id);
  }
  return out;
}

export function seedFromString(s: string): number {
  let h = 2166136261 >>> 0;
  const bytes =
    typeof TextEncoder !== 'undefined'
      ? new TextEncoder().encode(s)
      : Array.from(s, (ch) => ch.charCodeAt(0) & 0xff);
  for (let i = 0; i < bytes.length; i += 1) {
    h = (h ^ bytes[i]) >>> 0;
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h === 0 ? 0x5c7a91d3 : h;
}

export function activePetBonuses(s: SkyGardenState) {
  const empty = {
    speedBps: 0,
    mutBps: 0,
    pestDefBps: 0,
    stealDefBps: 0,
    goldBonusBps: 0,
    xpBonusBps: 0,
    autoWaterPlots: 0,
    pestRewardBps: 0,
    airshipBonusBps: 0,
  };
  if (!s.activePetId) return empty;
  const ps = s.pets[s.activePetId];
  const spec = PET_BY_ID[s.activePetId];
  if (!spec || !ps || !ps.unlocked || ps.stage < 1) return empty;
  const idx = Math.min(2, ps.stage - 1);
  return {
    speedBps: spec.speedBps[idx],
    mutBps: spec.mutBps[idx],
    pestDefBps: spec.pestDefBps[idx],
    stealDefBps: spec.stealDefBps[idx],
    goldBonusBps: spec.goldBonusBps ? spec.goldBonusBps[idx] : 0,
    xpBonusBps: spec.xpBonusBps ? spec.xpBonusBps[idx] : 0,
    autoWaterPlots: spec.autoWaterPlots ? spec.autoWaterPlots[idx] : 0,
    pestRewardBps: spec.pestRewardBps,
    airshipBonusBps: spec.airshipBonusBps,
  };
}

export function plotModifiers(plot: PlotState) {
  let speedBps = 0;
  let mutBps = 0;
  let pestDefBps = 0;
  let stealDefBps = 0;
  let goldBonusBps = 0;
  let xpBonusBps = 0;
  const pot = plot.potId ? POT_BY_ID[plot.potId] : undefined;
  if (pot) {
    speedBps += pot.speedBps;
    mutBps += pot.mutBps;
    pestDefBps += pot.pestDefBps;
    stealDefBps += pot.stealDefBps;
    goldBonusBps += pot.goldBonusBps ?? 0;
    xpBonusBps += pot.xpBonusBps ?? 0;
  }
  const lvl = Math.max(0, Math.min(MAX_POT_LEVEL, plot.potLevel));
  speedBps += lvl * 500;
  mutBps += lvl * 60;
  goldBonusBps += lvl * 400;
  stealDefBps += lvl * 500;
  const gem = plot.gemId ? GEM_BY_ID[plot.gemId] : undefined;
  if (gem) {
    speedBps += gem.speedBps;
    mutBps += gem.mutBps;
    pestDefBps += gem.pestDefBps;
    stealDefBps += gem.stealDefBps;
  }
  return { speedBps, mutBps, pestDefBps, stealDefBps, goldBonusBps, xpBonusBps };
}

/**
 * Whether everything a product needs can be planted from shop seeds on the unlocked tiers.
 * Hybrids need the breeding bench first, so an airship never asks for goods made of them.
 */
function canGrowIngredients(ingredients: Record<string, number>, maxTier: number): boolean {
  return Object.keys(ingredients).every((id) => {
    const p = PLANT_BY_ID[id];
    return Boolean(p) && !p.isHybrid && p.tier <= maxTier;
  });
}

export function generateAirshipOrder(
  seed: number,
  orderSeq: number,
  unlockedTiers: number,
  machines: Record<string, MachineState>,
): AirshipOrder {
  const maxTier = Math.max(0, unlockedTiers - 1);
  const pool: Array<{ id: string; kind: 'crop' | 'product'; baseSell: number }> = [];
  for (const p of PLANT_CATALOG) {
    if (!p.isHybrid && p.tier <= maxTier) {
      pool.push({ id: p.id, kind: 'crop', baseSell: p.baseSell });
    }
  }
  for (const pr of PRODUCT_CATALOG) {
    if (machines[pr.machineId]?.owned && canGrowIngredients(pr.ingredients, maxTier)) {
      pool.push({ id: pr.id, kind: 'product', baseSell: pr.baseSell });
    }
  }
  if (pool.length === 0) {
    pool.push({ id: 'sunflower', kind: 'crop', baseSell: 36 });
  }
  const crates: AirshipCrate[] = [];
  let grandGold = 0;
  for (let i = 0; i < 3; i += 1) {
    const salt = ((Math.imul(orderSeq, 977) >>> 0) + (Math.imul(i + 1, 31) >>> 0)) >>> 0;
    const h = skyHash32((seed ^ 0x7a1f) >>> 0, salt);
    const pick = pool[h % pool.length];
    const qty = pick.kind === 'product' ? 1 + ((h >>> 8) % 2) : 2 + ((h >>> 8) % 3);
    const rewardGold = Math.max(60, Math.floor((pick.baseSell * qty * 135) / 100));
    crates.push({
      crateIndex: i,
      itemId: pick.id,
      itemKind: pick.kind,
      quantity: qty,
      rewardGold,
      rewardXp: 20 + qty * 8 + maxTier * 6,
      rewardStarDust: 3 + maxTier,
      fulfilled: false,
    });
    grandGold += Math.floor(rewardGold / 2);
  }
  return {
    orderSeq,
    crates,
    grandRewardGold: grandGold + 180 + maxTier * 120,
    grandRewardStarDust: 10 + maxTier * 3,
    grandRewardGems: 3 + Math.floor(maxTier / 2),
    grandRewardXp: 80 + maxTier * 30,
  };
}

/** Bit-exact with Go `ComputeProsperityScore`. */
export function computeProsperityScore(s: SkyGardenState): number {
  let totalPotLvls = 0;
  for (const pl of s.plots) {
    if (pl.potId) totalPotLvls += pl.potLevel;
  }
  let machinesOwned = 0;
  for (const ms of Object.values(s.machines)) {
    if (ms?.owned) machinesOwned += 1;
  }
  let petStages = 0;
  for (const ps of Object.values(s.pets)) {
    if (ps?.unlocked) petStages += ps.stage;
  }
  let hybridsFound = 0;
  for (const [id, ok] of Object.entries(s.discoveredPlants)) {
    if (ok && PLANT_BY_ID[id]?.isHybrid) hybridsFound += 1;
  }
  const almanacTotal =
    Object.values(s.discoveredPlants).filter(Boolean).length +
    Object.values(s.discoveredMutations).filter(Boolean).length +
    Object.values(s.discoveredProducts).filter(Boolean).length;

  const score =
    Math.floor(s.gold / 10) +
    s.level * 250 +
    s.unlockedTiers * 400 +
    totalPotLvls * 120 +
    s.stats.totalHarvests * 15 +
    s.stats.rareHarvests * 90 +
    hybridsFound * 350 +
    machinesOwned * 300 +
    s.stats.productsCrafted * 45 +
    s.stats.airshipsLaunched * 500 +
    petStages * 200 +
    almanacTotal * 80;
  return Math.max(0, score);
}

function sanitizeCountMap(m?: Record<string, number>): void {
  if (!m) return;
  for (const key of Object.keys(m)) {
    if (!Number.isFinite(m[key]) || m[key] <= 0) {
      delete m[key];
    } else {
      m[key] = Math.floor(m[key]);
    }
  }
}

export function enforceGardenInvariants(s: SkyGardenState): void {
  s.schemaVersion = SCHEMA_VERSION;
  s.gold = Math.max(0, Math.floor(s.gold));
  s.starDust = Math.max(0, Math.floor(s.starDust));
  s.gems = Math.max(0, Math.floor(s.gems));
  s.xp = Math.max(0, Math.floor(s.xp));
  s.level = Math.max(1, Math.floor(s.level));
  s.unlockedTiers = Math.max(1, Math.min(NUM_TIERS, Math.floor(s.unlockedTiers)));
  s.nextLevelXp = xpForNextLevel(s.level);
  sanitizeCountMap(s.seeds);
  sanitizeCountMap(s.crops);
  sanitizeCountMap(s.rareCrops);
  sanitizeCountMap(s.sparePots);
  sanitizeCountMap(s.gemsBag);
  sanitizeCountMap(s.products);
  sanitizeCountMap(s.decorsBag);
  sanitizeCountMap(s.boostersBag);
  for (const pl of s.plots) {
    pl.potLevel = Math.max(0, Math.min(MAX_POT_LEVEL, Math.floor(pl.potLevel)));
    pl.progress = Math.max(0, Math.min(PROGRESS_MAX, Math.floor(pl.progress)));
  }
  if (s.activeBuffs && (s.activeBuffs.luckyEnhanceCharges ?? 0) < 0) {
    s.activeBuffs.luckyEnhanceCharges = 0;
  }
}

export function createGardenState(
  ownerId: string,
  ownerName: string,
  mode: SkyGardenMode = 'zen_garden',
  seed = 0,
  nowSec = Math.floor(Date.now() / 1000),
): SkyGardenState {
  const validMode: SkyGardenMode = isValidSkyGardenMode(mode) ? mode : 'zen_garden';
  const resolvedSeed = (seed >>> 0) || seedFromString(`${ownerId}:${validMode}`);
  const timeScale =
    validMode === 'harvest_festival' || validMode === 'coop_beanstalk'
      ? FESTIVAL_TIME_SCALE
      : 1;

  const plots: PlotState[] = Array.from({ length: TOTAL_PLOTS }, (_, idx) =>
    emptyPlot(idx),
  );
  for (let i = 0; i < 4; i += 1) plots[i].potId = 'terracotta';
  plots[0].plantId = 'sunflower';
  plots[0].plantSeq = 1;
  plots[1].plantId = 'sunflower';
  plots[1].plantSeq = 2;

  const machines: Record<string, MachineState> = {};
  for (const m of MACHINE_CATALOG) {
    machines[m.id] = { machineId: m.id, owned: false, remainingSec: 0 };
  }
  const pets: Record<string, PetState> = {};
  for (const pet of PET_CATALOG) {
    pets[pet.id] = {
      petId: pet.id,
      unlocked: pet.id === 'cloud_puppy',
      stage: pet.id === 'cloud_puppy' ? 1 : 0,
    };
  }

  const state: SkyGardenState = {
    schemaVersion: SCHEMA_VERSION,
    ownerId,
    ownerName,
    mode: validMode,
    gardenSeed: resolvedSeed,
    timeScale,
    lastTickSec: nowSec,
    actionSeq: 0,
    plantCounter: 2,
    weather: weatherAt(resolvedSeed, nowSec),
    marketEpoch: floorDiv(nowSec, MARKET_EPOCH_SEC),
    gold: STARTING_GOLD,
    starDust: STARTING_STAR_DUST,
    gems: STARTING_GEMS,
    level: 1,
    xp: 0,
    nextLevelXp: xpForNextLevel(1),
    unlockedTiers: 1,
    plots,
    seeds: { sunflower: 6, sun_rose: 3, dew_fern: 2 },
    crops: {},
    rareCrops: {},
    sparePots: { terracotta: 2 },
    gemsBag: {},
    products: {},
    machines,
    hybridBench: { remainingSec: 0 },
    airship: generateAirshipOrder(resolvedSeed, 1, 1, machines),
    pets,
    activePetId: 'cloud_puppy',
    discoveredPlants: { sunflower: true },
    discoveredMutations: {},
    discoveredProducts: {},
    claimedAlmanacMilestones: {},
    dailyDayKey: floorDiv(nowSec, 86400),
    dailyQuests: defaultDailyQuestsV2(),
    stats: {
      totalHarvests: 0,
      rareHarvests: 0,
      hybridsBred: 0,
      productsCrafted: 0,
      airshipsLaunched: 0,
      pestsCleared: 0,
      neighborsHelped: 0,
      stealsSucceeded: 0,
      peakPotLevel: 0,
      totalGoldEarned: 0,
    },
    prosperityScore: 0,
    appliedActionIds: [],
    decorsBag: {},
    floorDecors: defaultFloorDecors(),
    boostersBag: {},
    activeBuffs: {},
    campaign: {
      starsByStage: {},
      bestScoreByStage: {},
      claimedChapterChests: {},
    },
    streak: { day: 0, lastClaimDayKey: 0 },
    gardenPass: { points: 0, claimedTiers: {} },
    achievementsClaimed: {},
    dailyChestsClaimed: {},
    visitorClaims: {},
  };
  state.prosperityScore = computeProsperityScore(state);
  return state;
}

export function cloneGardenState(s: SkyGardenState): SkyGardenState {
  const floorDecors: Record<number, Array<string | null>> = {};
  for (const [k, arr] of Object.entries(s.floorDecors ?? defaultFloorDecors())) {
    floorDecors[Number(k)] = [...arr];
  }
  return {
    ...s,
    weather: { ...s.weather },
    plots: s.plots.map((pl) => ({ ...pl })),
    seeds: { ...s.seeds },
    crops: { ...s.crops },
    rareCrops: { ...s.rareCrops },
    sparePots: { ...s.sparePots },
    gemsBag: { ...s.gemsBag },
    products: { ...s.products },
    machines: Object.fromEntries(
      Object.entries(s.machines).map(([k, v]) => [k, { ...v }]),
    ),
    hybridBench: { ...s.hybridBench },
    airship: {
      ...s.airship,
      crates: s.airship.crates.map((c) => ({ ...c })),
    },
    pets: Object.fromEntries(
      Object.entries(s.pets).map(([k, v]) => [k, { ...v }]),
    ),
    discoveredPlants: { ...s.discoveredPlants },
    discoveredMutations: { ...s.discoveredMutations },
    discoveredProducts: { ...s.discoveredProducts },
    claimedAlmanacMilestones: { ...s.claimedAlmanacMilestones },
    dailyQuests: s.dailyQuests.map((q) => ({ ...q })),
    stats: { ...s.stats },
    appliedActionIds: [...s.appliedActionIds],
    decorsBag: { ...(s.decorsBag ?? {}) },
    floorDecors,
    boostersBag: { ...(s.boostersBag ?? {}) },
    activeBuffs: { ...(s.activeBuffs ?? {}) },
    campaign: {
      starsByStage: { ...(s.campaign?.starsByStage ?? {}) },
      bestScoreByStage: { ...(s.campaign?.bestScoreByStage ?? {}) },
      claimedChapterChests: { ...(s.campaign?.claimedChapterChests ?? {}) },
    },
    streak: { day: s.streak?.day ?? 0, lastClaimDayKey: s.streak?.lastClaimDayKey ?? 0 },
    gardenPass: {
      points: s.gardenPass?.points ?? 0,
      claimedTiers: { ...(s.gardenPass?.claimedTiers ?? {}) },
    },
    achievementsClaimed: { ...(s.achievementsClaimed ?? {}) },
    dailyChestsClaimed: { ...(s.dailyChestsClaimed ?? {}) },
    visitorClaims: { ...(s.visitorClaims ?? {}) },
  };
}

export function rollPlotMutation(
  seed: number,
  pl: PlotState,
  plant: PlantSpec,
  weather: WeatherSpec,
  bonusMutBps: number,
  epoch: number,
  activePetId: string,
): void {
  if (pl.mutation !== 'none') return;
  const totalMut = Math.max(
    0,
    Math.min(9500, plant.baseMutBps + weather.mutBonusBps + bonusMutBps + (pl.boostMut ? 3500 : 0)),
  );
  const salt =
    (Math.imul(pl.plotIndex + 1, 1009) ^
      Math.imul(pl.plantSeq, 65537) ^
      (epoch | 0)) >>>
    0;
  const h = skyHash32(seed, salt);
  if (h % 10000 >= totalMut) {
    pl.mutation = 'none';
    return;
  }
  let band = (h >>> 14) % 100;
  if (weather.id === 'crystal_mist' && band < 85) {
    band = Math.min(84, band + 15);
  } else if (weather.id === 'meteor_shower' || weather.id === 'aurora_storm') {
    band = Math.min(99, band + 20);
  }
  const tierIdx = Math.floor(pl.plotIndex / PLOTS_PER_TIER);
  const prismEligible =
    tierIdx >= 7 ||
    weather.id === 'aurora_storm' ||
    Boolean(pl.boostMut) ||
    activePetId === 'star_phoenix';

  if (prismEligible && band >= 92) {
    pl.mutation = 'prism';
  } else if (band >= 85) {
    pl.mutation = 'nebula';
  } else if (band >= 55) {
    pl.mutation = 'crystal';
  } else {
    pl.mutation = 'golden';
  }
}

/** Pure-integer weather-boundary catchup, bit-exact with Go `AdvanceGarden`. */
export function advanceGarden(
  s: SkyGardenState,
  fromSec: number,
  toSecInput: number,
): void {
  const toSec = Math.max(fromSec, Math.floor(toSecInput));
  if (s.timeScale <= 0) s.timeScale = 1;

  const petBonus = activePetBonuses(s);
  const tierBuffs = Array.from({ length: NUM_TIERS }, (_, t) =>
    computeFloorBuffs(s, t),
  );

  let cur = Math.floor(fromSec);
  while (cur < toSec) {
    const epoch = floorDiv(cur, WEATHER_CYCLE_SEC);
    const nextBoundary = (epoch + 1) * WEATHER_CYCLE_SEC;
    let stepEnd = toSec;
    let crossedBoundary = false;
    if (nextBoundary <= stepEnd) {
      stepEnd = nextBoundary;
      crossedBoundary = true;
    }
    if (s.activeBuffs?.weatherOverrideId) {
      const ovEnd = s.activeBuffs.weatherOverrideUntilSec ?? 0;
      if (ovEnd > cur && ovEnd < stepEnd) {
        stepEnd = ovEnd;
        crossedBoundary = false;
      }
    }

    const dt = stepEnd - cur;
    const dtEff = dt * s.timeScale;
    const weather = effectiveWeatherAt(s, cur);
    const pestWarded = stepEnd <= (s.activeBuffs?.pestWardUntilSec ?? 0);
    const isStormOrRain = weather.id === 'rainy' || weather.id === 'aurora_storm';

    const unlockedSlots = Math.min(s.plots.length, s.unlockedTiers * PLOTS_PER_TIER);
    for (let i = 0; i < unlockedSlots; i += 1) {
      const pl = s.plots[i];
      if (!pl.plantId) continue;
      const plant = PLANT_BY_ID[pl.plantId];
      if (!plant || plant.growthSec <= 0) continue;

      const tierIdx = Math.min(NUM_TIERS - 1, Math.floor(i / PLOTS_PER_TIER));
      const fBuff = tierBuffs[tierIdx];

      if (
        pl.progress < PROGRESS_MAX &&
        (weather.autoWater ||
          (isStormOrRain && (fBuff.autoWaterOnStorm || pl.potId === 'thunder_gold')))
      ) {
        pl.watered = true;
      }

      if (pl.progress < PROGRESS_MAX) {
        const mods = plotModifiers(pl);
        const waterBonus = pl.watered
          ? WATERED_SPEED_BPS + fBuff.waterBonusBps
          : 0;
        const pestPenalty =
          pl.pest === 'bug'
            ? BUG_PENALTY_BPS
            : pl.pest === 'crow'
              ? CROW_PENALTY_BPS
              : 0;
        const effSpeed = Math.max(
          MIN_EFF_SPEED_BPS,
          weather.speedBps +
            mods.speedBps +
            petBonus.speedBps +
            fBuff.speedBps +
            waterBonus -
            pestPenalty,
        );
        const num = pl.progressRem + dtEff * effSpeed;
        const delta = Math.floor(num / plant.growthSec);
        pl.progressRem = num % plant.growthSec;
        if (delta > 0) {
          const nextProg = pl.progress + delta;
          if (nextProg >= PROGRESS_MAX) {
            pl.progress = PROGRESS_MAX;
            pl.progressRem = 0;
            rollPlotMutation(
              s.gardenSeed,
              pl,
              plant,
              weather,
              mods.mutBps + petBonus.mutBps + fBuff.mutBps,
              epoch,
              s.activePetId,
            );
          } else {
            pl.progress = nextProg;
          }
        }
      }

      if (
        crossedBoundary &&
        !pestWarded &&
        pl.pest === 'none' &&
        pl.progress >= 2000 &&
        pl.progress < 9500
      ) {
        const mods = plotModifiers(pl);
        const basePest = Math.floor((1400 * weather.pestBps) / 10000);
        const totalPestDef = mods.pestDefBps + petBonus.pestDefBps + fBuff.pestDefBps;
        const chance = Math.max(
          0,
          Math.min(5000, basePest - Math.floor(totalPestDef / 2)),
        );
        if (chance > 0) {
          const salt =
            (Math.imul(pl.plotIndex + 1, 3571) ^
              Math.imul(pl.plantSeq, 131071) ^
              Math.imul((epoch + 1) | 0, 2654435761)) >>>
            0;
          const h = skyHash32((s.gardenSeed ^ 0x91e1) >>> 0, salt);
          if (h % 10000 < chance) {
            pl.pest = (h >>> 16) % 100 < 65 ? 'bug' : 'crow';
          }
        }
      }
    }

    // Sakura Bunny deterministic auto-water strictly on crossed 180s boundary.
    if (crossedBoundary && petBonus.autoWaterPlots > 0) {
      let rem = petBonus.autoWaterPlots;
      for (let i = 0; i < unlockedSlots && rem > 0; i += 1) {
        const pl = s.plots[i];
        if (pl.plantId && !pl.watered && pl.progress < PROGRESS_MAX) {
          pl.watered = true;
          rem -= 1;
        }
      }
    }

    for (const mSpec of MACHINE_CATALOG) {
      const ms = s.machines[mSpec.id];
      if (!ms || !ms.owned || !ms.activeRecipeId) continue;
      ms.remainingSec -= dtEff;
      if (ms.remainingSec <= 0) {
        ms.remainingSec = 0;
        ms.readyOutputId = ms.activeRecipeId;
        ms.activeRecipeId = undefined;
      }
    }

    if (s.hybridBench.activeHybridId) {
      s.hybridBench.remainingSec -= dtEff;
      if (s.hybridBench.remainingSec <= 0) {
        s.hybridBench.remainingSec = 0;
        s.hybridBench.readyHybridId = s.hybridBench.activeHybridId;
        s.hybridBench.activeHybridId = undefined;
      }
    }

    cur = stepEnd;
  }

  if (s.activeBuffs) {
    if (
      s.activeBuffs.weatherOverrideId &&
      toSec >= (s.activeBuffs.weatherOverrideUntilSec ?? 0)
    ) {
      s.activeBuffs.weatherOverrideId = undefined;
      s.activeBuffs.weatherOverrideUntilSec = undefined;
    }
    if (
      (s.activeBuffs.pestWardUntilSec ?? 0) > 0 &&
      toSec >= (s.activeBuffs.pestWardUntilSec ?? 0)
    ) {
      s.activeBuffs.pestWardUntilSec = undefined;
    }
  }

  s.lastTickSec = toSec;
  s.weather = effectiveWeatherAt(s, toSec);
  s.marketEpoch = floorDiv(toSec, MARKET_EPOCH_SEC);

  const dayKey = floorDiv(toSec, 86400);
  if (dayKey > s.dailyDayKey) {
    s.dailyDayKey = dayKey;
    s.dailyQuests = defaultDailyQuestsV2();
    s.dailyChestsClaimed = {};
  }

  enforceGardenInvariants(s);
  s.prosperityScore = computeProsperityScore(s);
}

export function addXp(s: SkyGardenState, delta: number): void {
  if (delta <= 0) return;
  s.xp += delta;
  let need = xpForNextLevel(s.level);
  while (s.xp >= need) {
    s.xp -= need;
    s.level += 1;
    s.gold += 80 + s.level * 35;
    s.starDust += 4 + Math.floor(s.level / 2);
    s.gems += 2;
    need = xpForNextLevel(s.level);
  }
  s.nextLevelXp = need;
}

export function addMasteryPoints(s: SkyGardenState, delta: number): void {
  if (delta <= 0) return;
  if (!s.gardenPass) {
    s.gardenPass = { points: 0, claimedTiers: {} };
  }
  s.gardenPass.points += Math.floor(delta);
}

export function bumpQuest(s: SkyGardenState, id: string, delta: number): void {
  if (delta <= 0) return;
  const q = s.dailyQuests.find((item) => item.id === id && !item.claimed);
  if (q) {
    q.progress = Math.min(q.target, q.progress + delta);
  }
}

export function recordActionId(s: SkyGardenState, actId: string): void {
  if (!actId) return;
  s.appliedActionIds.push(actId);
  if (s.appliedActionIds.length > MAX_ACTION_LOG) {
    s.appliedActionIds = s.appliedActionIds.slice(-MAX_ACTION_LOG);
  }
}

export function getUnlockedPlot(s: SkyGardenState, plotIndex?: number): PlotState | null {
  if (typeof plotIndex !== 'number' || !Number.isInteger(plotIndex)) return null;
  if (plotIndex < 0 || plotIndex >= TOTAL_PLOTS || plotIndex >= s.unlockedTiers * PLOTS_PER_TIER) {
    return null;
  }
  return s.plots[plotIndex] ?? null;
}

function gardenStorageKey(ownerId: string): string {
  return `${OFFLINE_GARDEN_STORAGE_KEY}:${ownerId || 'local-human'}`;
}

/** The copy saved on this device exactly as it was left, so the caller can show what grew since. */
export function readSavedGarden(ownerId: string, ownerName: string): SkyGardenState | null {
  if (typeof window === 'undefined') return null;
  try {
    const own = window.localStorage.getItem(gardenStorageKey(ownerId));
    // Older versions kept one garden for every account on the device.
    const raw = own ?? window.localStorage.getItem(OFFLINE_GARDEN_STORAGE_KEY);
    if (!raw) return null;
    const saved = hydrateGardenState(JSON.parse(raw));
    if (!saved) return null;
    if (!own && saved.ownerId !== ownerId && saved.ownerId !== 'local-human') return null;
    saved.ownerName = ownerName || saved.ownerName;
    return saved;
  } catch {
    return null;
  }
}

export function loadOfflineGardenState(
  ownerId: string,
  ownerName: string,
  nowSec = Math.floor(Date.now() / 1000),
): SkyGardenState {
  const saved = readSavedGarden(ownerId, ownerName);
  if (!saved) return createGardenState(ownerId, ownerName, 'zen_garden', 0, nowSec);
  advanceGarden(saved, saved.lastTickSec || nowSec, nowSec);
  return saved;
}

export function saveOfflineGardenState(state: SkyGardenState, ownerId = state.ownerId): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(gardenStorageKey(ownerId), JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

export function loadGardenQueue(ownerId: string): GardenActionPayload[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(`${gardenStorageKey(ownerId)}:queue`);
    const list: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(list)
      ? list.filter((a): a is GardenActionPayload => Boolean(a && typeof a.type === 'string'))
      : [];
  } catch {
    return [];
  }
}

export function saveGardenQueue(ownerId: string, queue: GardenActionPayload[]): void {
  if (typeof window === 'undefined') return;
  try {
    const key = `${gardenStorageKey(ownerId)}:queue`;
    if (queue.length === 0) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(queue));
  } catch {
    // Ignore quota errors
  }
}
