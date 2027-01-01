import { applyGardenAction } from '@/lib/minigame/skygarden/actions';
import {
  CAMPAIGN_STAGE_BY_ID,
  MACHINE_CATALOG,
  PLANT_CATALOG,
  WEATHER_CATALOG,
} from '@/lib/minigame/skygarden/catalog';
import {
  advanceGarden,
  computeProsperityScore,
  createGardenState,
  seedFromString,
  skyHash32,
} from '@/lib/minigame/skygarden/core';
import {
  type CampaignRunMetrics,
  type CampaignRunState,
  type CampaignStageGoal,
  type CampaignStageSpec,
  type GardenActionPayload,
  type GardenActionResult,
  PLOTS_PER_TIER,
  PROGRESS_MAX,
  type SkyGardenState,
} from '@/lib/minigame/skygarden/types';

export function meetsCampaignGoal(
  goal: CampaignStageGoal,
  metrics: CampaignRunMetrics,
): boolean {
  if (goal.harvests !== undefined && metrics.harvests < goal.harvests) return false;
  if (goal.waters !== undefined && metrics.waters < goal.waters) return false;
  if (goal.goldEarned !== undefined && metrics.goldEarned < goal.goldEarned) return false;
  if (goal.cratesDelivered !== undefined && metrics.cratesDelivered < goal.cratesDelivered) {
    return false;
  }
  if (goal.airshipsLaunched !== undefined && metrics.airshipsLaunched < goal.airshipsLaunched) {
    return false;
  }
  if (goal.pestsCleared !== undefined && metrics.pestsCleared < goal.pestsCleared) return false;
  if (goal.rareHarvests !== undefined && metrics.rareHarvests < goal.rareHarvests) return false;
  if (goal.prismHarvests !== undefined && metrics.prismHarvests < goal.prismHarvests) return false;
  if (goal.hybridsBred !== undefined && metrics.hybridsBred < goal.hybridsBred) return false;
  if (goal.productsCrafted !== undefined && metrics.productsCrafted < goal.productsCrafted) {
    return false;
  }
  if (goal.peakPotLevel !== undefined && metrics.peakPotLevel < goal.peakPotLevel) return false;
  if (goal.prosperityScore !== undefined && metrics.prosperityScore < goal.prosperityScore) {
    return false;
  }
  return true;
}

export function evaluateCampaignStars(
  stage: CampaignStageSpec,
  metrics: CampaignRunMetrics,
): 0 | 1 | 2 | 3 {
  if (meetsCampaignGoal(stage.star3Goal, metrics)) return 3;
  if (meetsCampaignGoal(stage.star2Goal, metrics)) return 2;
  if (meetsCampaignGoal(stage.star1Goal, metrics)) return 1;
  return 0;
}

function emptyMetrics(prosperityScore: number): CampaignRunMetrics {
  return {
    harvests: 0,
    waters: 0,
    goldEarned: 0,
    cratesDelivered: 0,
    airshipsLaunched: 0,
    pestsCleared: 0,
    rareHarvests: 0,
    prismHarvests: 0,
    hybridsBred: 0,
    productsCrafted: 0,
    peakPotLevel: 0,
    prosperityScore,
  };
}

/**
 * Launches a local playable timed Campaign Stage trial garden tailored to the stage chapter,
 * speed scale, forced weather, boss pest waves, and starting workshop/seed supplies.
 */
export function createCampaignStageRun(
  stageId: string,
  playerGarden: Pick<SkyGardenState, 'ownerId' | 'ownerName' | 'activePetId' | 'pets'>,
  nowSec = Math.floor(Date.now() / 1000),
): CampaignRunState | null {
  const stage = CAMPAIGN_STAGE_BY_ID[stageId];
  if (!stage) return null;

  const seed = seedFromString(`campaign:${stage.id}:${playerGarden.ownerId}`);
  const garden = createGardenState(
    playerGarden.ownerId,
    playerGarden.ownerName,
    'harvest_festival',
    seed,
    nowSec,
  );
  garden.timeScale = stage.timeScale;

  // Grant chapter-appropriate tiers, pots, starting gold, dust, machines & seeds
  const tiers = Math.min(10, Math.max(1, stage.chapter === 1 ? 1 : stage.chapter + 1));
  garden.unlockedTiers = tiers;
  garden.gold = 600 + stage.chapter * 1400;
  garden.starDust = 20 + stage.chapter * 18;
  garden.gems = 20 + stage.chapter * 6;

  // Carry over player's active guardian pet if unlocked
  if (playerGarden.activePetId && playerGarden.pets[playerGarden.activePetId]?.unlocked) {
    garden.pets[playerGarden.activePetId] = { ...playerGarden.pets[playerGarden.activePetId] };
    garden.activePetId = playerGarden.activePetId;
  }

  // Equip starter pots across active tier(s)
  const potId =
    stage.chapter >= 6
      ? 'aurora_glass'
      : stage.chapter >= 5
        ? 'dragon_jade'
        : stage.chapter >= 4
          ? 'ember_phoenix'
          : stage.chapter >= 3
            ? 'frost_crystal'
            : stage.chapter >= 2
              ? 'sky_ceramic'
              : 'terracotta';
  const starterPlotCount = Math.min(tiers * PLOTS_PER_TIER, stage.chapter >= 4 ? 12 : 8);
  for (let i = 0; i < starterPlotCount; i += 1) {
    garden.plots[i].potId = potId;
    if (i < 4 && !garden.plots[i].plantId) {
      garden.plots[i].plantId = 'sunflower';
      garden.plots[i].plantSeq = i + 1;
      garden.plantCounter = Math.max(garden.plantCounter, i + 1);
    }
  }

  // Unlock chapter-relevant seeds & starter crops
  for (const p of PLANT_CATALOG) {
    if (!p.isHybrid && p.tier < tiers) {
      garden.seeds[p.id] = Math.max(garden.seeds[p.id] ?? 0, 5);
      if (stage.chapter >= 2) {
        garden.crops[p.id] = Math.max(garden.crops[p.id] ?? 0, 2);
      }
    }
  }
  // Unlock starter machines for workshop/hybrid/high stages
  if (stage.chapter >= 2) {
    for (const m of MACHINE_CATALOG) {
      if (m.tier < tiers) {
        garden.machines[m.id].owned = true;
      }
    }
  }
  if (stage.id === '4-2') {
    garden.boostersBag = { lucky_clover_talisman: 3, quick_dew: 2 };
    garden.starDust += 120;
    garden.gold += 6000;
  } else if (stage.id === '5-2' || stage.id === '6-3') {
    garden.boostersBag = { mutation_serum: 3, quick_dew: 2, auto_harvester_drone: 1 };
  }

  const endsAtSec = nowSec + stage.durationSec;
  if (stage.forcedWeather) {
    garden.activeBuffs = {
      ...(garden.activeBuffs ?? {}),
      weatherOverrideId: stage.forcedWeather,
      weatherOverrideUntilSec: endsAtSec + 60,
    };
    garden.weather = WEATHER_CATALOG[stage.forcedWeather];
  }
  garden.prosperityScore = computeProsperityScore(garden);

  return {
    stageId: stage.id,
    stage,
    phase: 'playing',
    startedAtSec: nowSec,
    endsAtSec,
    lastTickSec: nowSec,
    nextBossWaveSec: stage.bossPestIntervalSec ? nowSec + stage.bossPestIntervalSec : 0,
    bossWavesTriggered: 0,
    garden,
    metrics: emptyMetrics(garden.prosperityScore),
    earnedStars: 0,
    committed: false,
  };
}

function injectBossPestWave(run: CampaignRunState, waveNum: number): void {
  const g = run.garden;
  const limit = Math.min(g.plots.length, g.unlockedTiers * PLOTS_PER_TIER);
  let spawned = 0;
  const targetCount = run.stage.chapter >= 5 ? 3 : 2;
  // Walk every plot from a seeded start, so a wave always lands when anything is growing.
  const start = skyHash32((g.gardenSeed ^ 0x55a1) >>> 0, waveNum * 31) % limit;
  for (let offset = 0; offset < limit && spawned < targetCount; offset += 1) {
    const idx = (start + offset * 3) % limit;
    const pl = g.plots[idx];
    if (pl && pl.plantId && pl.pest === 'none') {
      pl.pest = waveNum % 2 === 0 ? 'crow' : 'bug';
      spawned += 1;
    }
  }
}

export function tickCampaignStageRun(
  run: CampaignRunState,
  nowSec = Math.floor(Date.now() / 1000),
): boolean {
  if (run.phase === 'finished') return false;
  const safeNow = Math.max(run.lastTickSec, Math.floor(nowSec));
  const effNow = Math.min(safeNow, run.endsAtSec);

  advanceGarden(run.garden, run.garden.lastTickSec, effNow);

  if (run.stage.bossPestIntervalSec && run.nextBossWaveSec > 0) {
    while (run.nextBossWaveSec <= effNow) {
      run.bossWavesTriggered += 1;
      injectBossPestWave(run, run.bossWavesTriggered);
      run.nextBossWaveSec += run.stage.bossPestIntervalSec;
    }
  }

  run.lastTickSec = effNow;
  run.metrics.prosperityScore = run.garden.prosperityScore;
  run.metrics.peakPotLevel = Math.max(
    run.metrics.peakPotLevel,
    run.garden.stats.peakPotLevel,
  );
  run.earnedStars = evaluateCampaignStars(run.stage, run.metrics);

  if (safeNow >= run.endsAtSec) {
    run.phase = 'finished';
    return true;
  }
  return false;
}

export function applyCampaignStageAction(
  run: CampaignRunState,
  payload: GardenActionPayload,
  nowSec = Math.floor(Date.now() / 1000),
): { ok: true; result: GardenActionResult } | { ok: false; error: string } {
  if (run.phase === 'finished') {
    return { ok: false, error: 'Màn Hành Trình Mây đã kết thúc' };
  }
  if (tickCampaignStageRun(run, nowSec)) {
    return { ok: false, error: 'Hết thời gian màn Hành Trình Mây' };
  }

  const g = run.garden;
  const beforeHarvests = g.stats.totalHarvests;
  const beforeRare = g.stats.rareHarvests;
  const beforeHybrids = g.stats.hybridsBred;
  const beforeCrafted = g.stats.productsCrafted;
  const beforeAirships = g.stats.airshipsLaunched;
  const beforePests = g.stats.pestsCleared;
  const beforeGoldEarned = g.stats.totalGoldEarned;
  const beforePrismCount = Object.entries(g.rareCrops)
    .filter(([k]) => k.endsWith(':prism'))
    .reduce((acc, [, v]) => acc + v, 0);

  const actType = (payload.type ?? '').trim().toLowerCase();
  if (actType === 'finish_stage') {
    run.phase = 'finished';
    run.earnedStars = evaluateCampaignStars(run.stage, run.metrics);
    return {
      ok: true,
      result: {
        actionType: 'finish_stage',
        messageVi: `Kết thúc màn ${run.stage.id} (${run.earnedStars}/3 Sao)`,
        success: true,
      },
    };
  }

  const res = applyGardenAction(g, payload, nowSec);
  if (!res.ok) return res;

  run.metrics.harvests += Math.max(0, g.stats.totalHarvests - beforeHarvests);
  run.metrics.rareHarvests += Math.max(0, g.stats.rareHarvests - beforeRare);
  run.metrics.hybridsBred += Math.max(0, g.stats.hybridsBred - beforeHybrids);
  run.metrics.productsCrafted += Math.max(0, g.stats.productsCrafted - beforeCrafted);
  run.metrics.airshipsLaunched += Math.max(0, g.stats.airshipsLaunched - beforeAirships);
  run.metrics.pestsCleared += Math.max(0, g.stats.pestsCleared - beforePests);
  run.metrics.goldEarned += Math.max(0, g.stats.totalGoldEarned - beforeGoldEarned);
  if (actType === 'water') run.metrics.waters += 1;
  if (actType === 'batch_water') {
    run.metrics.waters += res.result.affectedPlots?.length ?? 0;
  }
  if (actType === 'fulfill_airship') run.metrics.cratesDelivered += 1;

  const afterPrismCount = Object.entries(g.rareCrops)
    .filter(([k]) => k.endsWith(':prism'))
    .reduce((acc, [, v]) => acc + v, 0);
  run.metrics.prismHarvests += Math.max(0, afterPrismCount - beforePrismCount);
  run.metrics.peakPotLevel = Math.max(run.metrics.peakPotLevel, g.stats.peakPotLevel);
  run.metrics.prosperityScore = g.prosperityScore;
  run.earnedStars = evaluateCampaignStars(run.stage, run.metrics);

  return res;
}

export function commitCampaignStageCompletion(
  persistentGarden: SkyGardenState,
  run: CampaignRunState,
  nowSec = Math.floor(Date.now() / 1000),
): { ok: true; result: GardenActionResult } | { ok: false; error: string } {
  if (run.committed) {
    return { ok: false, error: 'Kết quả màn chơi đã được ghi nhận' };
  }
  const stars = evaluateCampaignStars(run.stage, run.metrics);
  if (stars < 1) {
    return { ok: false, error: 'Chưa đạt tối thiểu 1 Sao để hoàn thành màn' };
  }
  const res = applyGardenAction(
    persistentGarden,
    {
      type: 'complete_campaign_stage',
      stageId: run.stageId,
      stars,
      score: run.metrics.prosperityScore,
    },
    nowSec,
  );
  if (res.ok) {
    run.committed = true;
    run.phase = 'finished';
  }
  return res;
}

export function countRipePlotsInRun(run: CampaignRunState): number {
  const limit = run.garden.unlockedTiers * PLOTS_PER_TIER;
  let ripe = 0;
  for (let i = 0; i < limit; i += 1) {
    const pl = run.garden.plots[i];
    if (pl?.plantId && pl.progress >= PROGRESS_MAX) ripe += 1;
  }
  return ripe;
}
