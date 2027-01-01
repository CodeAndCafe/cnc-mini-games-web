import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import {
  ACHIEVEMENT_CATALOG,
  ALMANAC_MILESTONES,
  BOOSTER_CATALOG,
  CAMPAIGN_PROP_SPRITES,
  CAMPAIGN_STAGES,
  CHAPTER_CHESTS,
  DAILY_CHESTS,
  DECOR_CATALOG,
  GARDEN_PASS_TIERS,
  GEM_CATALOG,
  getTierBackdropUrl,
  getTierSkyTheme,
  GUIDE_STEP_SPRITES,
  GUIDE_STEPS_VI,
  HYBRID_PLANTS,
  MACHINE_CATALOG,
  MARKET_ITEM_ORDER,
  masteryRankTitle,
  mutationValueMultiplierBps,
  NPC_NEIGHBORS,
  PET_CATALOG,
  PLANT_CATALOG,
  POT_CATALOG,
  PRODUCT_CATALOG,
  PROP_SPRITES,
  SKYGARDEN_ASSETS,
  SKYGARDEN_MODE_LIST,
  SKYGARDEN_SHEET_URLS,
  SKYGARDEN_SPRITES,
  SPECIAL_ICON_SPRITES,
  STREAK_DAYS,
  TIER_CATALOG,
  TIER_SIGNATURE_PLANT_IDS,
  TOOL_SPRITES,
  UI_ICON_SPRITES,
  VISITOR_CATALOG,
  WEATHER_CATALOG,
} from '@/lib/minigame/skygarden/catalog';
import {
  activeVisitorAt,
  advanceGarden,
  applyCampaignStageAction,
  applyGardenAction,
  applySkyGardenRoomAction,
  buildNpcGarden,
  cloneGardenState,
  commitCampaignStageCompletion,
  computeOfflineSummary,
  createCampaignStageRun,
  createGardenState,
  createSkyGardenRoomGame,
  floorDiv,
  hydrateGardenState,
  interactNeighbor,
  marketHotDealsAt,
  marketPriceMultBps,
  skyHash32,
  tickCampaignStageRun,
  tickSkyGardenRoomGame,
  weatherAt,
} from '@/lib/minigame/skygarden/engine';
import {
  playSkyGardenHarvestCombo,
  playSkyGardenSfx,
} from '@/lib/minigame/skygarden/soundFx';
import {
  CONTRACT_VERSION,
  DECORS_PER_TIER,
  MARKET_EPOCH_SEC,
  MARKET_HOT_DEAL_MULT_BPS,
  MAX_POT_LEVEL,
  NUM_TIERS,
  PLOTS_PER_TIER,
  PROGRESS_MAX,
  type SpriteCell,
  TOTAL_PLOTS,
} from '@/lib/minigame/skygarden/types';
import { verifySkyGardenResult } from '@/lib/minigame/verifier/verifySkyGarden';

import {
  SkyGardenDrawers,
  type SkyGardenDrawerTab,
} from '@/components/minigame/skygarden/SkyGardenDrawers';
import { SkyGardenTopHud } from '@/components/minigame/skygarden/SkyGardenTopHud';
import {
  computeSkyGardenNextHint,
  SkyGardenFourStepGuide,
} from '@/components/minigame/skygarden/SkyGardenVisualGuide';

// Copy of the file the Go engine tests export, so CI can read it without the API repo.
const GOLDEN_VECTORS_PATH = path.join(
  process.cwd(),
  'src/lib/minigame/skygarden/testdata/skygarden_golden_vectors.json',
);
const API_GOLDEN_VECTORS_PATH = path.resolve(
  process.cwd(),
  '../cnc-mini-games-api/internal/minigame/skygarden/testdata/skygarden_golden_vectors.json',
);

interface GoldenPlot {
  plotIndex: number;
  potId?: string;
  potLevel: number;
  plantId?: string;
  plantSeq: number;
  progress: number;
  progressRem: number;
  watered: boolean;
  mutation: string;
  pest: string;
}

interface GoldenVector {
  seed: number;
  startSec: number;
  endSec: number;
  hashChecks: Record<string, number>;
  weatherAtStart: string;
  weatherAtEnd: string;
  hotDealsAtEnd: [string, string];
  visitorAtEnd: string;
  marketSample: Record<string, number>;
  gold: number;
  starDust: number;
  gems: number;
  level: number;
  xp: number;
  prosperityScore: number;
  plots: GoldenPlot[];
}

interface GoldenHydrationCheck {
  legacyJson: Record<string, unknown>;
  expectedPlotCount: number;
  expectedSchemaVersion: number;
  expectedGold: number;
  expectedLevel: number;
  expectedUnlockedTiers: number;
  expectedPlot0PlantId: string;
  expectedPlot0Progress: number;
  expectedMachineCount: number;
  expectedPetCount: number;
  expectedDailyQuestCount: number;
  expectedProsperityScore: number;
}

describe('Sky Garden (Vuon May) 2.0 Deterministic Engine - Bit-Exact Go Parity & Full v2 Suite', () => {
  it('matches all locked 2.0 catalog counts, MarketItemOrder (60), and star unlock thresholds', () => {
    assert.equal(CONTRACT_VERSION, 'skygarden-v2');
    assert.equal(NUM_TIERS, 10);
    assert.equal(PLOTS_PER_TIER, 8);
    assert.equal(TOTAL_PLOTS, 80);
    assert.equal(DECORS_PER_TIER, 3);

    assert.equal(TIER_CATALOG.length, 10);
    assert.deepEqual(
      TIER_CATALOG.map((t) => t.unlockStars),
      [0, 3, 8, 14, 20, 27, 33, 40, 46, 52],
    );
    assert.equal(PLANT_CATALOG.length, 36);
    assert.equal(HYBRID_PLANTS.length, 12);
    assert.equal(POT_CATALOG.length, 16);
    assert.equal(GEM_CATALOG.length, 4);
    assert.equal(MACHINE_CATALOG.length, 8);
    assert.equal(PRODUCT_CATALOG.length, 24);
    assert.equal(PET_CATALOG.length, 8);
    assert.equal(DECOR_CATALOG.length, 8);
    assert.equal(BOOSTER_CATALOG.length, 8);
    assert.equal(Object.keys(WEATHER_CATALOG).length, 6);
    assert.equal(CAMPAIGN_STAGES.length, 18);
    assert.equal(CHAPTER_CHESTS.length, 6);
    assert.equal(DAILY_CHESTS.length, 3);
    assert.equal(STREAK_DAYS.length, 7);
    assert.equal(GARDEN_PASS_TIERS.length, 30);
    assert.equal(ACHIEVEMENT_CATALOG.length, 24);
    assert.equal(ALMANAC_MILESTONES.length, 8);
    assert.equal(VISITOR_CATALOG.length, 4);
    assert.equal(NPC_NEIGHBORS.length, 4);

    // MarketItemOrder preserves exact 42 legacy indices, then 12 new plants, then 6 new products
    assert.equal(MARKET_ITEM_ORDER.length, 60);
    assert.equal(MARKET_ITEM_ORDER[0], 'sunflower');
    assert.equal(MARKET_ITEM_ORDER[23], 'celestial_bonsai');
    assert.equal(MARKET_ITEM_ORDER[24], 'sun_juice');
    assert.equal(MARKET_ITEM_ORDER[41], 'celestial_macaron');
    assert.equal(MARKET_ITEM_ORDER[42], 'volt_lily');
    assert.equal(MARKET_ITEM_ORDER[53], 'eternal_world_tree');
    assert.equal(MARKET_ITEM_ORDER[54], 'volt_tonic');
    assert.equal(MARKET_ITEM_ORDER[59], 'galaxy_crown_mantle');
    assert.equal(mutationValueMultiplierBps('prism'), 60000);
  });

  it(
    'keeps the golden vectors identical to the Go export',
    { skip: !fs.existsSync(API_GOLDEN_VECTORS_PATH) },
    () => {
      const read = (file: string): unknown =>
        JSON.parse(fs.readFileSync(file, 'utf8'));
      assert.deepEqual(
        read(GOLDEN_VECTORS_PATH),
        read(API_GOLDEN_VECTORS_PATH),
      );
    },
  );

  it('produces bit-exact 0-drift parity against Go v2 golden vectors (5 seeds x 72h + 48->80 hydration)', () => {
    assert.equal(
      fs.existsSync(GOLDEN_VECTORS_PATH),
      true,
      `Expected Go v2 golden vectors file at ${GOLDEN_VECTORS_PATH}`,
    );
    const parsed = JSON.parse(fs.readFileSync(GOLDEN_VECTORS_PATH, 'utf8')) as {
      contractVersion: string;
      numTiers: number;
      totalPlots: number;
      vectors: GoldenVector[];
      hydrationCheck: GoldenHydrationCheck;
    };
    assert.equal(parsed.contractVersion, 'skygarden-v2');
    assert.equal(parsed.numTiers, 10);
    assert.equal(parsed.totalPlots, 80);
    assert.equal(parsed.vectors.length, 5);

    for (const vec of parsed.vectors) {
      assert.equal(skyHash32(vec.seed, 0), vec.hashChecks.salt_0);
      assert.equal(skyHash32(vec.seed, 1), vec.hashChecks.salt_1);
      assert.equal(
        skyHash32(vec.seed, 0x9e3779b1),
        vec.hashChecks['salt_0x9e3779b1'],
      );
      assert.equal(weatherAt(vec.seed, vec.startSec).id, vec.weatherAtStart);
      assert.equal(weatherAt(vec.seed, vec.endSec).id, vec.weatherAtEnd);
      assert.deepEqual([...marketHotDealsAt(vec.seed, vec.endSec)], vec.hotDealsAtEnd);
      assert.equal(activeVisitorAt(vec.seed, vec.endSec).visitor.id, vec.visitorAtEnd);

      const mktEpoch = floorDiv(vec.endSec, MARKET_EPOCH_SEC);
      for (const hotId of vec.hotDealsAtEnd) {
        assert.equal(
          marketPriceMultBps(vec.seed, mktEpoch, hotId),
          MARKET_HOT_DEAL_MULT_BPS,
        );
      }
      for (const [itemId, expectedMult] of Object.entries(vec.marketSample)) {
        assert.equal(
          marketPriceMultBps(vec.seed, mktEpoch, itemId),
          expectedMult,
          `Market price drift for seed=${vec.seed} item=${itemId}`,
        );
      }

      const g = createGardenState(
        'golden-player',
        'Vườn Chuẩn',
        'zen_garden',
        vec.seed,
        vec.startSec,
      );
      applyGardenAction(
        g,
        { actionId: 'g1', type: 'place_pot', plotIndex: 4, potId: 'terracotta' },
        vec.startSec + 5,
      );
      applyGardenAction(
        g,
        { actionId: 'g2', type: 'plant', plotIndex: 2, plantId: 'sun_rose' },
        vec.startSec + 10,
      );
      applyGardenAction(
        g,
        { actionId: 'g3', type: 'plant', plotIndex: 3, plantId: 'dew_fern' },
        vec.startSec + 15,
      );
      applyGardenAction(
        g,
        { actionId: 'g4', type: 'water', plotIndex: 0 },
        vec.startSec + 20,
      );
      applyGardenAction(
        g,
        { actionId: 'g5', type: 'water', plotIndex: 2 },
        vec.startSec + 25,
      );

      const tMid = vec.startSec + 240;
      advanceGarden(g, g.lastTickSec, tMid);
      applyGardenAction(g, { actionId: 'g6', type: 'harvest', plotIndex: 0 }, tMid);
      applyGardenAction(
        g,
        { actionId: 'g7', type: 'plant', plotIndex: 0, plantId: 'sunflower' },
        tMid + 5,
      );
      applyGardenAction(
        g,
        { actionId: 'g8', type: 'enhance_pot', plotIndex: 0 },
        tMid + 10,
      );

      // 1 big 72h jump == 1000 incremental ticks == Go vector bit-for-bit!
      const gStep = cloneGardenState(g);
      advanceGarden(g, g.lastTickSec, vec.endSec);

      const jumpSec = vec.endSec - gStep.lastTickSec;
      const stepSize = Math.floor(jumpSec / 1000);
      let cur = gStep.lastTickSec;
      for (let i = 0; i < 1000; i += 1) {
        const next = i === 999 ? vec.endSec : cur + stepSize;
        advanceGarden(gStep, cur, next);
        cur = next;
      }

      assert.equal(g.gold, vec.gold, `seed ${vec.seed} gold drift`);
      assert.equal(g.starDust, vec.starDust, `seed ${vec.seed} starDust drift`);
      assert.equal(g.gems, vec.gems, `seed ${vec.seed} gems drift`);
      assert.equal(g.level, vec.level, `seed ${vec.seed} level drift`);
      assert.equal(g.xp, vec.xp, `seed ${vec.seed} xp drift`);
      assert.equal(
        g.prosperityScore,
        vec.prosperityScore,
        `seed ${vec.seed} prosperityScore drift`,
      );
      assert.equal(g.prosperityScore, gStep.prosperityScore);

      for (let i = 0; i < 8; i += 1) {
        const got = g.plots[i];
        const exp = vec.plots[i];
        assert.equal(got.potId ?? '', exp.potId ?? '');
        assert.equal(got.potLevel, exp.potLevel);
        assert.equal(got.plantId ?? '', exp.plantId ?? '');
        assert.equal(got.plantSeq, exp.plantSeq);
        assert.equal(got.progress, exp.progress);
        assert.equal(got.progressRem, exp.progressRem);
        assert.equal(got.watered, exp.watered);
        assert.equal(got.mutation, exp.mutation);
        assert.equal(got.pest, exp.pest);
        assert.deepEqual(got, gStep.plots[i]);
      }
    }

    // Legacy v1 48-plot -> v2 80-plot hydration vector parity
    const hc = parsed.hydrationCheck;
    const hydrated = hydrateGardenState(hc.legacyJson);
    assert.ok(hydrated, 'hydrateGardenState must migrate legacy 48-plot saves');
    assert.equal(hydrated.plots.length, hc.expectedPlotCount);
    assert.equal(hydrated.schemaVersion, hc.expectedSchemaVersion);
    assert.equal(hydrated.gold, hc.expectedGold);
    assert.equal(hydrated.level, hc.expectedLevel);
    assert.equal(hydrated.unlockedTiers, hc.expectedUnlockedTiers);
    assert.equal(hydrated.plots[0].plantId, hc.expectedPlot0PlantId);
    assert.equal(hydrated.plots[0].progress, hc.expectedPlot0Progress);
    assert.equal(Object.keys(hydrated.machines).length, hc.expectedMachineCount);
    assert.equal(Object.keys(hydrated.pets).length, hc.expectedPetCount);
    assert.equal(hydrated.dailyQuests.length, hc.expectedDailyQuestCount);
    assert.equal(hydrated.prosperityScore, hc.expectedProsperityScore);
  });

  it('proves 100% reachability of all 12 secret hybrids and all 24 crafted machine products', () => {
    let now = 1_760_100_000;
    const g = createGardenState('artisan', 'Nghệ Nhân', 'zen_garden', 777, now);
    g.gold = 2_000_000;
    g.unlockedTiers = NUM_TIERS;
    for (const p of PLANT_CATALOG) {
      if (!p.isHybrid) g.crops[p.id] = 10;
    }

    for (const hybrid of HYBRID_PLANTS) {
      assert.ok(hybrid.parentA && hybrid.parentB);
      const start = applyGardenAction(
        g,
        { type: 'start_hybrid', parentA: hybrid.parentA, parentB: hybrid.parentB },
        now,
      );
      assert.equal(start.ok, true, `start_hybrid failed for ${hybrid.id}`);
      now += 50;
      const collect = applyGardenAction(g, { type: 'collect_hybrid' }, now);
      assert.equal(collect.ok, true, `collect_hybrid failed for ${hybrid.id}`);
      assert.equal(g.discoveredPlants[hybrid.id], true);
      assert.ok((g.seeds[hybrid.id] ?? 0) >= 2);
      g.crops[hybrid.id] = 5;
    }
    assert.equal(g.stats.hybridsBred, 12);

    for (const m of MACHINE_CATALOG) {
      const bought = applyGardenAction(g, { type: 'buy_machine', machineId: m.id }, now);
      assert.equal(bought.ok, true, `buy_machine failed for ${m.id}`);
    }
    for (const pr of PRODUCT_CATALOG) {
      const started = applyGardenAction(g, { type: 'start_craft', recipeId: pr.id }, now);
      assert.equal(started.ok, true, `start_craft failed for ${pr.id}`);
      now += pr.craftSec + 5;
      const collected = applyGardenAction(
        g,
        { type: 'collect_craft', machineId: pr.machineId },
        now,
      );
      assert.equal(collected.ok, true, `collect_craft failed for ${pr.id}`);
      assert.equal(g.discoveredProducts[pr.id], true);
      assert.ok((g.products[pr.id] ?? 0) >= 1);
    }
    assert.equal(g.stats.productsCrafted, 24);
  });

  it('executes all 15 new 2.0 actions, offline catch-up summary, and playable local campaign stages', () => {
    let now = 1_760_300_000;
    const g = createGardenState('v2-hero', 'Nông Dân 2.0', 'zen_garden', 2026, now);
    g.gold = 250_000;
    g.starDust = 500;
    g.gems = 200;

    // Decors: buy, place, remove
    assert.equal(applyGardenAction(g, { type: 'buy_decor', decorId: 'cloud_windmill' }, now).ok, true);
    assert.equal(applyGardenAction(g, { type: 'place_decor', tierIndex: 0, decorSlot: 0, decorId: 'cloud_windmill' }, now).ok, true);
    assert.equal(g.floorDecors?.[0]?.[0], 'cloud_windmill');
    assert.equal(applyGardenAction(g, { type: 'remove_decor', tierIndex: 0, decorSlot: 0 }, now).ok, true);
    assert.equal(g.floorDecors?.[0]?.[0], null);
    assert.equal(g.decorsBag?.cloud_windmill, 1);

    // Boosters: buy & use plot/global boosters
    assert.equal(applyGardenAction(g, { type: 'buy_booster', boosterId: 'quick_dew', quantity: 2 }, now).ok, true);
    assert.equal(applyGardenAction(g, { type: 'use_booster', boosterId: 'quick_dew', plotIndex: 0 }, now).ok, true);
    assert.ok(g.plots[0].progress >= 4000);
    assert.equal(applyGardenAction(g, { type: 'use_booster', boosterId: 'golden_fertilizer', plotIndex: 0 }, now).ok, true);
    assert.equal(g.plots[0].boostFert, true);
    assert.equal(applyGardenAction(g, { type: 'use_booster', boosterId: 'mutation_serum', plotIndex: 0 }, now).ok, true);
    assert.equal(g.plots[0].boostMut, true);
    assert.equal(applyGardenAction(g, { type: 'use_booster', boosterId: 'pest_ward_bell' }, now).ok, true);
    assert.ok((g.activeBuffs?.pestWardUntilSec ?? 0) > now);
    assert.equal(applyGardenAction(g, { type: 'use_booster', boosterId: 'rain_caller_scroll' }, now).ok, true);
    assert.equal(g.weather.id, 'rainy');
    assert.equal(applyGardenAction(g, { type: 'use_booster', boosterId: 'lucky_clover_talisman' }, now).ok, true);
    assert.equal(g.activeBuffs?.luckyEnhanceCharges, 1);

    // Batch plant, batch water, offline catch-up summary, batch harvest
    assert.equal(applyGardenAction(g, { type: 'batch_plant', plantId: 'sun_rose', plotIndices: [2, 3] }, now).ok, true);
    assert.equal(g.plots[2].plantId, 'sun_rose');
    assert.equal(g.plots[3].plantId, 'sun_rose');

    const beforeOffline = cloneGardenState(g);
    now += 900; // 15 min (>= 600s)
    advanceGarden(g, g.lastTickSec, now);
    assert.equal(computeOfflineSummary(beforeOffline, g, 300), null);
    const summary = computeOfflineSummary(beforeOffline, g, 900);
    assert.ok(summary && summary.newlyRipenedPlots >= 4 && summary.ripePlotIndices.length >= 4);

    const bh = applyGardenAction(g, { type: 'batch_harvest', plotIndices: [0, 1, 2, 3] }, now);
    assert.equal(bh.ok, true);
    assert.ok((g.crops.sunflower ?? 0) >= 6); // plot 0 had golden_fertilizer (+2)

    // Auto-harvester drone & batch_water
    assert.equal(applyGardenAction(g, { type: 'batch_plant', plantId: 'sunflower', plotIndices: [0, 1] }, now).ok, true);
    g.plots[0].watered = false;
    g.plots[1].watered = false;
    assert.equal(applyGardenAction(g, { type: 'batch_water', plotIndices: [0] }, now).ok, true);
    assert.equal(g.plots[0].watered, true);
    assert.equal(applyGardenAction(g, { type: 'use_booster', boosterId: 'auto_harvester_drone' }, now).ok, true);
    assert.equal(g.plots[1].watered, true);

    // Streak, Garden Pass, Visitor, Daily Chest, Achievements
    assert.equal(applyGardenAction(g, { type: 'claim_streak' }, now).ok, true);
    assert.equal(g.streak?.day, 1);
    assert.equal(applyGardenAction(g, { type: 'claim_streak' }, now + 60).ok, false);
    assert.equal(applyGardenAction(g, { type: 'trade_visitor', offerIndex: 0 }, now).ok, true);
    assert.equal(applyGardenAction(g, { type: 'trade_visitor', offerIndex: 0 }, now + 10).ok, false);

    if (g.gardenPass) g.gardenPass.points = 600;
    assert.equal(masteryRankTitle(600), 'Nghệ Nhân Hoa');
    assert.equal(applyGardenAction(g, { type: 'claim_garden_pass', passTier: 1 }, now).ok, true);
    assert.equal(g.gardenPass?.claimedTiers[1], true);

    g.dailyQuests[0].progress = g.dailyQuests[0].target;
    g.dailyQuests[1].progress = g.dailyQuests[1].target;
    assert.equal(applyGardenAction(g, { type: 'claim_daily_chest', chestId: 'daily_2' }, now).ok, true);
    assert.equal(g.dailyChestsClaimed?.daily_2, true);

    g.stats.totalHarvests = 30;
    assert.equal(applyGardenAction(g, { type: 'claim_achievement', achievementId: 'harvests_25' }, now).ok, true);
    assert.equal(g.achievementsClaimed?.harvests_25, true);

    // Playable Campaign Stage Runner (1-1 normal + 1-3 boss pest waves + chapter chest)
    const run1 = createCampaignStageRun('1-1', g, now);
    assert.ok(run1);
    assert.equal(run1.garden.timeScale, 6);
    assert.equal(run1.garden.weather.id, 'sunny');
    for (let k = 0; k < 4; k += 1) {
      applyCampaignStageAction(run1, { type: 'water', plotIndex: k }, now + 1);
    }
    tickCampaignStageRun(run1, now + 12);
    applyCampaignStageAction(run1, { type: 'batch_harvest', plotIndices: [0, 1, 2, 3] }, now + 12);
    assert.ok(run1.earnedStars >= 1);
    assert.equal(commitCampaignStageCompletion(g, run1, now + 15).ok, true);
    assert.ok((g.campaign?.starsByStage['1-1'] ?? 0) >= 1);

    // Boss Stage 1-3 spawns boss pest waves automatically
    const bossRun = createCampaignStageRun('1-3', g, now);
    assert.ok(bossRun);
    tickCampaignStageRun(bossRun, now + 20);
    assert.ok(bossRun.bossWavesTriggered >= 1);
    const hasBossPest = bossRun.garden.plots.slice(0, 8).some((pl) => pl.pest !== 'none');
    assert.equal(hasBossPest, true);

    // Complete 1-2 & 1-3 with 3 stars -> claim chapter 1 chest (6 stars) & unlock tier 2 free by stars!
    assert.equal(applyGardenAction(g, { type: 'complete_campaign_stage', stageId: '1-1', stars: 3, score: 5000 }, now + 20).ok, true);
    assert.equal(applyGardenAction(g, { type: 'complete_campaign_stage', stageId: '1-2', stars: 3, score: 6000 }, now + 25).ok, true);
    assert.equal(applyGardenAction(g, { type: 'claim_chapter_chest', chapterId: 'ch1' }, now + 30).ok, true);
    assert.equal(g.campaign?.claimedChapterChests.ch1, true);
    const goldBeforeTier = g.gold;
    assert.equal(applyGardenAction(g, { type: 'unlock_tier', tierIndex: 1 }, now + 35).ok, true);
    assert.equal(g.unlockedTiers, 2);
    assert.equal(g.gold, goldBeforeTier); // Free via >= 3 campaign stars!
  });

  it('enforces idempotent actionId, anti-double-harvest, anti-double-steal, and multiplayer verification', () => {
    const startSec = 1_760_200_000;
    const g = createGardenState('u1', 'Player 1', 'zen_garden', 42, startSec);
    advanceGarden(g, startSec, startSec + 60);

    const h1 = applyGardenAction(g, { actionId: 'harv-1', type: 'harvest', plotIndex: 0 }, startSec + 60);
    assert.equal(h1.ok, true);
    const cropsAfterFirst = g.crops.sunflower ?? 0;

    const hDup = applyGardenAction(g, { actionId: 'harv-1', type: 'harvest', plotIndex: 0 }, startSec + 61);
    assert.equal(hDup.ok, true);
    if (hDup.ok) assert.equal(hDup.result.deduplicated, true);
    assert.equal(g.crops.sunflower, cropsAfterFirst);

    const h2 = applyGardenAction(g, { actionId: 'harv-2', type: 'harvest', plotIndex: 0 }, startSec + 62);
    assert.equal(h2.ok, false);

    const npc = buildNpcGarden(NPC_NEIGHBORS[0].targetId, startSec);
    assert.ok(npc);
    const ripeIdx = npc.plots.findIndex(
      (pl) => pl.plantId && pl.progress >= PROGRESS_MAX && !pl.stealLocked,
    );
    assert.ok(ripeIdx >= 0);
    assert.equal(
      interactNeighbor(g, npc, { actionId: 'steal-1', action: 'steal', plotIndex: ripeIdx }, startSec + 65).ok,
      true,
    );
    assert.equal(
      interactNeighbor(g, npc, { actionId: 'steal-2', action: 'steal', plotIndex: ripeIdx }, startSec + 66).ok,
      false,
    );

    const room = createSkyGardenRoomGame({
      matchId: 'sg-test-room',
      mode: 'harvest_festival',
      playerName: 'Player 1',
      playerId: 'u1',
      playerCount: 3,
      durationSec: 180,
      nowSec: startSec,
    });
    assert.equal(
      applySkyGardenRoomAction(room, 'u1', { type: 'harvest', plotIndex: 0 }, startSec + 20).ok,
      true,
    );
    assert.equal(tickSkyGardenRoomGame(room, startSec + 185), true);
    assert.equal(room.phase, 'finished');
    assert.equal(room.finalStandings.length, 3);

    const verified = verifySkyGardenResult(room, { myActorId: 'u1', isOffline: true });
    assert.equal(verified.integrityPassed, true);
  });

  it('passes 520 randomized 72-hour virtual-time fuzz scenarios with 0 invariant violations & 0 catchup drift', () => {
    const TOTAL_SEEDS = 520;
    const BASE_TS = 1_760_500_000;
    const JUMP_72H = 72 * 3600;

    for (let sIdx = 1; sIdx <= TOTAL_SEEDS; sIdx += 1) {
      const seed = skyHash32(0x2026cafe, sIdx);
      const g = createGardenState(`fuzz-${sIdx}`, 'Fuzzer', 'zen_garden', seed, BASE_TS);
      let now = BASE_TS;

      for (let step = 0; step < 8; step += 1) {
        const roll = skyHash32(seed, step * 97 + 13);
        now += 15 + (roll % 90);
        advanceGarden(g, g.lastTickSec, now);

        const plotIndex = roll % 4;
        const pl = g.plots[plotIndex];
        if (pl.plantId && pl.progress >= PROGRESS_MAX) {
          applyGardenAction(g, { type: 'harvest', plotIndex }, now);
        } else if (pl.pest !== 'none') {
          applyGardenAction(g, { type: 'clear_pest', plotIndex }, now);
        } else if (!pl.plantId && pl.potId) {
          const choices = ['sunflower', 'sun_rose', 'dew_fern'] as const;
          applyGardenAction(g, { type: 'plant', plotIndex, plantId: choices[(roll >>> 4) % 3] }, now);
        } else if (pl.plantId && !pl.watered) {
          applyGardenAction(g, { type: 'water', plotIndex }, now);
        } else if (step % 3 === 0) {
          applyGardenAction(g, { type: 'enhance_pot', plotIndex }, now);
        } else {
          const firstCrop = Object.keys(g.crops)[0];
          if (firstCrop) {
            applyGardenAction(g, { type: 'sell_market', itemId: firstCrop, itemKind: 'crop', quantity: 1 }, now);
          }
        }
      }

      const endSec = now + JUMP_72H;
      const gSliced = cloneGardenState(g);
      advanceGarden(g, g.lastTickSec, endSec);
      for (let k = 1; k <= 36; k += 1) {
        const target = k === 36 ? endSec : now + k * 7200;
        advanceGarden(gSliced, gSliced.lastTickSec, target);
      }

      assert.equal(g.prosperityScore, gSliced.prosperityScore);
      assert.equal(g.gold, gSliced.gold);
      assert.equal(g.weather.id, gSliced.weather.id);
      assert.equal(g.plots.length, TOTAL_PLOTS);
      assert.ok(g.gold >= 0 && g.starDust >= 0 && g.gems >= 0 && g.xp >= 0);
      assert.ok(g.unlockedTiers >= 1 && g.unlockedTiers <= NUM_TIERS);
      for (const pl of g.plots) {
        assert.ok(pl.potLevel >= 0 && pl.potLevel <= MAX_POT_LEVEL);
        assert.ok(pl.progress >= 0 && pl.progress <= PROGRESS_MAX);
      }
    }
  });

  it('maps all 23 assets on disk, 13 sprite sheets, 10 tier backdrops, and 151 unique valid sprite cells', () => {
    assert.equal(Object.keys(SKYGARDEN_ASSETS).length, 23);
    assert.equal(Object.keys(SKYGARDEN_SHEET_URLS).length, 13);
    assert.equal(TIER_SIGNATURE_PLANT_IDS.length, 10);
    assert.equal(GUIDE_STEPS_VI.length, 4);

    // Verify all 23 WebP files exist on disk in public/minigames/skygarden/
    const root = process.cwd();
    for (const [key, relUrl] of Object.entries(SKYGARDEN_ASSETS)) {
      const diskPath = path.join(root, 'public', relUrl.replace(/^\//, ''));
      assert.equal(fs.existsSync(diskPath), true, `Missing asset ${key} at ${diskPath}`);
    }

    assert.equal(getTierBackdropUrl(0), SKYGARDEN_ASSETS.backdrop);
    assert.equal(getTierBackdropUrl(2), SKYGARDEN_ASSETS.backdropSunset);
    assert.equal(getTierBackdropUrl(4), SKYGARDEN_ASSETS.backdropSakura);
    assert.equal(getTierBackdropUrl(5), SKYGARDEN_ASSETS.backdropCosmos);
    assert.equal(getTierBackdropUrl(6), SKYGARDEN_ASSETS.backdropStorm);
    assert.equal(getTierBackdropUrl(7), SKYGARDEN_ASSETS.backdropAurora);
    assert.equal(getTierBackdropUrl(9), SKYGARDEN_ASSETS.backdropCosmos);
    assert.equal(getTierSkyTheme(4), 'sakura');
    assert.equal(getTierSkyTheme(6), 'storm');
    assert.equal(getTierSkyTheme(8), 'aurora');

    const allCells: Array<{ label: string; cell: SpriteCell }> = [
      ...PLANT_CATALOG.map((p) => ({ label: `plant:${p.id}`, cell: p.sprite })),
      ...POT_CATALOG.map((p) => ({ label: `pot:${p.id}`, cell: p.sprite })),
      ...PET_CATALOG.map((p) => ({ label: `pet:${p.id}`, cell: p.sprite })),
      ...MACHINE_CATALOG.map((m) => ({ label: `machine:${m.id}`, cell: m.sprite })),
      ...Object.entries(PROP_SPRITES).map(([k, cell]) => ({ label: `prop:${k}`, cell })),
      ...PRODUCT_CATALOG.map((pr) => ({ label: `product:${pr.id}`, cell: pr.sprite })),
      ...GEM_CATALOG.map((g) => ({ label: `gem:${g.id}`, cell: g.sprite })),
      ...DECOR_CATALOG.map((d) => ({ label: `decor:${d.id}`, cell: d.sprite })),
      ...BOOSTER_CATALOG.map((b) => ({ label: `booster:${b.id}`, cell: b.sprite })),
      ...Object.values(WEATHER_CATALOG).map((w) => ({ label: `weather:${w.id}`, cell: w.sprite })),
      ...Object.entries(TOOL_SPRITES).map(([k, cell]) => ({ label: `tool:${k}`, cell })),
      ...Object.entries(UI_ICON_SPRITES).map(([k, cell]) => ({ label: `ui:${k}`, cell })),
      ...NPC_NEIGHBORS.map((n) => ({ label: `npc:${n.targetId}`, cell: n.sprite })),
      ...SKYGARDEN_MODE_LIST.map((m) => ({ label: `mode:${m.id}`, cell: m.sprite })),
      ...Object.entries(GUIDE_STEP_SPRITES).map(([k, cell]) => ({ label: `guide:${k}`, cell })),
      ...Object.entries(SPECIAL_ICON_SPRITES).map(([k, cell]) => ({ label: `special:${k}`, cell })),
      ...Object.entries(CAMPAIGN_PROP_SPRITES).map(([k, cell]) => ({ label: `campaign:${k}`, cell })),
    ];

    const seen = new Set<string>();
    for (const { label, cell } of allCells) {
      assert.ok(SKYGARDEN_SHEET_URLS[cell.sheet], `Unknown sheet for ${label}`);
      assert.ok(cell.col >= 0 && cell.col < cell.cols, `Invalid col for ${label}`);
      assert.ok(cell.row >= 0 && cell.row < cell.rows, `Invalid row for ${label}`);
      const key = `${cell.sheet}:${cell.col},${cell.row}`;
      assert.equal(seen.has(key), false, `Duplicate sprite cell ${key} for ${label}`);
      seen.add(key);
    }
    assert.equal(seen.size, 151);
    assert.equal(Object.keys(SKYGARDEN_SPRITES).length, 151);

    // Safe SSR no-op audio calls & sharedArcadeAudio guardrail
    playSkyGardenSfx('decor_chime');
    playSkyGardenSfx('pet_chirp');
    playSkyGardenSfx('level_up');
    playSkyGardenHarvestCombo(5);
    const sfxSrc = fs.readFileSync(
      path.join(root, 'src/lib/minigame/skygarden/soundFx.ts'),
      'utf8',
    );
    assert.equal(sfxSrc.includes('sharedArcadeAudio'), true);
    assert.equal(sfxSrc.includes('new AudioContext('), false);
    assert.equal(sfxSrc.includes('new AudioCtx('), false);
  });

  it('keeps existing UI drawers, HUD, and 4-step guide SSR rendering cleanly with zero <select>', () => {
    const startSec = 1_760_600_000;
    const g = createGardenState('ui-tester', 'Người Chơi', 'zen_garden', 99, startSec);

    // A new garden has bare ground: the hint puts a pot there itself.
    const first = computeSkyGardenNextHint(g, 0);
    assert.equal(first.action?.type, 'place_pot');
    assert.equal(applyGardenAction(cloneGardenState(g), first.action!, startSec).ok, true);

    // Trouble on another tier comes first and leads the player there.
    g.unlockedTiers = 2;
    const far = g.plots[PLOTS_PER_TIER];
    far.potId = 'terracotta';
    far.plantId = 'sunflower';
    far.pest = 'bug';
    assert.equal(computeSkyGardenNextHint(g, 0).targetTier, 1);

    const tabs: SkyGardenDrawerTab[] = [
      'shop',
      'hybrid',
      'machines',
      'airship',
      'social',
      'almanac',
    ];
    for (const tab of tabs) {
      const html = renderToStaticMarkup(
        React.createElement(SkyGardenDrawers, {
          activeTab: tab,
          onTabChange: () => undefined,
          garden: g,
          selectedPlotIndex: 0,
          neighbors: [],
          visitingNeighbor: null,
          busy: false,
          canSubmitZenScore: true,
          submittingZenScore: false,
          onAction: () => undefined,
          onVisitNeighbor: () => undefined,
          onLeaveNeighbor: () => undefined,
          onInteractNeighbor: () => undefined,
          onSubmitZenScore: () => undefined,
        }),
      );
      assert.ok(html.includes('sg-sprite'), `Drawer tab ${tab} must render painted sprites`);
      if (tab === 'hybrid') {
        assert.equal(html.includes('<select'), false);
      }
    }

    const hudHtml = renderToStaticMarkup(
      React.createElement(SkyGardenTopHud, {
        mode: 'zen_garden',
        myGarden: g,
        remainingSec: null,
        canFinishSoloEarly: false,
        muted: false,
        showGuide: true,
        nextHint: first,
        onToggleGuide: () => undefined,
        onToggleMute: () => undefined,
        onFinishSoloEarly: () => undefined,
        onExit: () => undefined,
        onFollowHint: () => undefined,
        onOpenPetTab: () => undefined,
      }),
    );
    assert.ok(hudHtml.includes('gems-tools-weather-sheet.webp'));
    assert.ok(hudHtml.includes(first.titleVi));

    const guideHtml = renderToStaticMarkup(
      React.createElement(SkyGardenFourStepGuide),
    );
    assert.ok(guideHtml.includes('Gieo Hạt'));
    assert.ok(guideHtml.includes('Khinh Khí Cầu'));
  });
});
