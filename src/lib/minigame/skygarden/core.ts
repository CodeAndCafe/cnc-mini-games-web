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
  type AirshipCrate,
  type AirshipOrder,
  type DailyQuestState,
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
  MARKET_MAX_MULT_BPS,
  MARKET_MIN_MULT_BPS,
  MAX_ACTION_LOG,
  MAX_POT_LEVEL,
  MIN_EFF_SPEED_BPS,
  NUM_TIERS,
  PLOTS_PER_TIER,
  PROGRESS_MAX,
  STARTING_GEMS,
  STARTING_GOLD,
  STARTING_STAR_DUST,
  TOTAL_PLOTS,
  WATERED_SPEED_BPS,
  WEATHER_CYCLE_SEC,
} from '@/lib/minigame/skygarden/types';

const OFFLINE_GARDEN_STORAGE_KEY = 'cnc_mg_skygarden_zen_v1';

/** Bit-exact 32-bit hash identical to Go `skygarden.SkyHash32`. */
export function skyHash32(seed: number, salt: number): number {
  let x = ((seed >>> 0) ^ (salt >>> 0)) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
}

export function floorDiv(a: number, b: number): number {
  return Math.floor(a / b);
}

/** Deterministic weather at unix timestamp `tsSec`, bit-exact with Go `WeatherAt`. */
export function weatherAt(gardenSeed: number, tsSec: number): WeatherSpec {
  const epoch = floorDiv(tsSec, WEATHER_CYCLE_SEC);
  const salt = Math.imul(epoch | 0, 0x9e3779b1) >>> 0;
  const roll = skyHash32(gardenSeed, salt) % 100;
  if (roll < 45) return WEATHER_CATALOG.sunny;
  if (roll < 75) return WEATHER_CATALOG.rainy;
  if (roll < 92) return WEATHER_CATALOG.crystal_mist;
  return WEATHER_CATALOG.meteor_shower;
}

/** Deterministic market multiplier in [7000..15500] bps, bit-exact with Go `MarketPriceMultBps`. */
export function marketPriceMultBps(
  gardenSeed: number,
  marketEpoch: number,
  itemId: string,
): number {
  const itemIdx = MARKET_INDEX_BY_ID[itemId];
  if (itemIdx === undefined) return 10000;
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

function defaultDailyQuests(): DailyQuestState[] {
  return [
    { id: 'harvest_crops', labelVi: 'Thu hoạch 6 cây trên mây', progress: 0, target: 6, rewardGold: 220, rewardStarDust: 6, rewardGems: 2, claimed: false },
    { id: 'water_plots', labelVi: 'Tưới nước 6 lượt', progress: 0, target: 6, rewardGold: 160, rewardStarDust: 5, rewardGems: 1, claimed: false },
    { id: 'craft_products', labelVi: 'Chế biến 2 đặc sản mây', progress: 0, target: 2, rewardGold: 320, rewardStarDust: 8, rewardGems: 3, claimed: false },
    { id: 'airship_crates', labelVi: 'Giao 3 kiện Khinh Khí Cầu', progress: 0, target: 3, rewardGold: 450, rewardStarDust: 12, rewardGems: 4, claimed: false },
  ];
}

export function activePetBonuses(s: SkyGardenState) {
  const empty = { speedBps: 0, mutBps: 0, pestDefBps: 0, stealDefBps: 0, pestRewardBps: 0, airshipBonusBps: 0 };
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
  const pot = plot.potId ? POT_BY_ID[plot.potId] : undefined;
  if (pot) {
    speedBps += pot.speedBps;
    mutBps += pot.mutBps;
    pestDefBps += pot.pestDefBps;
    stealDefBps += pot.stealDefBps;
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
  return { speedBps, mutBps, pestDefBps, stealDefBps, goldBonusBps };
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
    if (machines[pr.machineId]?.owned) {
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

function sanitizeCountMap(m: Record<string, number>): void {
  for (const key of Object.keys(m)) {
    if (!Number.isFinite(m[key]) || m[key] <= 0) {
      delete m[key];
    } else {
      m[key] = Math.floor(m[key]);
    }
  }
}

export function enforceGardenInvariants(s: SkyGardenState): void {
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
  for (const pl of s.plots) {
    pl.potLevel = Math.max(0, Math.min(MAX_POT_LEVEL, Math.floor(pl.potLevel)));
    pl.progress = Math.max(0, Math.min(PROGRESS_MAX, Math.floor(pl.progress)));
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

  const plots: PlotState[] = Array.from({ length: TOTAL_PLOTS }, (_, idx) => ({
    plotIndex: idx,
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
  }));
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
    dailyQuests: defaultDailyQuests(),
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
  };
  state.prosperityScore = computeProsperityScore(state);
  return state;
}

export function cloneGardenState(s: SkyGardenState): SkyGardenState {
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
  };
}

function rollPlotMutation(
  seed: number,
  pl: PlotState,
  plant: PlantSpec,
  weather: WeatherSpec,
  bonusMutBps: number,
  epoch: number,
): void {
  if (pl.mutation !== 'none') return;
  const totalMut = Math.max(
    0,
    Math.min(8500, plant.baseMutBps + weather.mutBonusBps + bonusMutBps),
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
  } else if (weather.id === 'meteor_shower') {
    band = Math.min(99, band + 20);
  }
  pl.mutation = band >= 85 ? 'nebula' : band >= 55 ? 'crystal' : 'golden';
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
    const dt = stepEnd - cur;
    const dtEff = dt * s.timeScale;
    const weather = weatherAt(s.gardenSeed, cur);

    const unlockedSlots = Math.min(s.plots.length, s.unlockedTiers * PLOTS_PER_TIER);
    for (let i = 0; i < unlockedSlots; i += 1) {
      const pl = s.plots[i];
      if (!pl.plantId) continue;
      const plant = PLANT_BY_ID[pl.plantId];
      if (!plant || plant.growthSec <= 0) continue;

      if (weather.autoWater && pl.progress < PROGRESS_MAX) {
        pl.watered = true;
      }
      if (pl.progress < PROGRESS_MAX) {
        const mods = plotModifiers(pl);
        const waterBonus = pl.watered ? WATERED_SPEED_BPS : 0;
        const pestPenalty =
          pl.pest === 'bug'
            ? BUG_PENALTY_BPS
            : pl.pest === 'crow'
              ? CROW_PENALTY_BPS
              : 0;
        const effSpeed = Math.max(
          MIN_EFF_SPEED_BPS,
          weather.speedBps + mods.speedBps + petBonus.speedBps + waterBonus - pestPenalty,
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
              mods.mutBps + petBonus.mutBps,
              epoch,
            );
          } else {
            pl.progress = nextProg;
          }
        }
      }

      if (
        crossedBoundary &&
        pl.pest === 'none' &&
        pl.progress >= 2000 &&
        pl.progress < 9500
      ) {
        const mods = plotModifiers(pl);
        const basePest = Math.floor((1400 * weather.pestBps) / 10000);
        const chance = Math.max(
          0,
          Math.min(5000, basePest - Math.floor((mods.pestDefBps + petBonus.pestDefBps) / 2)),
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

  s.lastTickSec = toSec;
  s.weather = weatherAt(s.gardenSeed, toSec);
  s.marketEpoch = floorDiv(toSec, MARKET_EPOCH_SEC);

  const dayKey = floorDiv(toSec, 86400);
  if (dayKey > s.dailyDayKey) {
    s.dailyDayKey = dayKey;
    s.dailyQuests = defaultDailyQuests();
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


export function loadOfflineGardenState(
  ownerId: string,
  ownerName: string,
  nowSec = Math.floor(Date.now() / 1000),
): SkyGardenState {
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(OFFLINE_GARDEN_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SkyGardenState;
        if (parsed && Array.isArray(parsed.plots) && parsed.plots.length === TOTAL_PLOTS) {
          parsed.ownerName = ownerName || parsed.ownerName;
          advanceGarden(parsed, parsed.lastTickSec || nowSec, nowSec);
          return parsed;
        }
      }
    } catch {
      // Ignore corrupt storage
    }
  }
  return createGardenState(ownerId, ownerName, 'zen_garden', 0, nowSec);
}

export function saveOfflineGardenState(state: SkyGardenState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(OFFLINE_GARDEN_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

