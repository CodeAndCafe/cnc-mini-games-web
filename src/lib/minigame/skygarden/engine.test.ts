import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import {
  GEM_CATALOG,
  getTierBackdropUrl,
  GUIDE_STEP_SPRITES,
  GUIDE_STEPS_VI,
  HYBRID_PLANTS,
  MACHINE_CATALOG,
  NPC_NEIGHBORS,
  PET_CATALOG,
  PLANT_CATALOG,
  POT_CATALOG,
  PRODUCT_CATALOG,
  PROP_SPRITES,
  SKYGARDEN_ASSETS,
  SKYGARDEN_MODE_LIST,
  SKYGARDEN_SHEET_URLS,
  TIER_SIGNATURE_PLANT_IDS,
  TOOL_SPRITES,
  UI_ICON_SPRITES,
  WEATHER_CATALOG,
} from '@/lib/minigame/skygarden/catalog';
import {
  advanceGarden,
  applyGardenAction,
  applySkyGardenRoomAction,
  buildNpcGarden,
  cloneGardenState,
  createGardenState,
  createSkyGardenRoomGame,
  floorDiv,
  interactNeighbor,
  marketPriceMultBps,
  skyHash32,
  tickSkyGardenRoomGame,
  weatherAt,
} from '@/lib/minigame/skygarden/engine';
import {
  type SpriteCell,
  MARKET_EPOCH_SEC,
  MAX_POT_LEVEL,
  NUM_TIERS,
  PROGRESS_MAX,
} from '@/lib/minigame/skygarden/types';

import {
  type SkyGardenDrawerTab,
  SkyGardenDrawers,
} from '@/components/minigame/skygarden/SkyGardenDrawers';
import { SkyGardenTopHud } from '@/components/minigame/skygarden/SkyGardenTopHud';
import {
  computeSkyGardenNextHint,
  SkyGardenFourStepGuide,
} from '@/components/minigame/skygarden/SkyGardenVisualGuide';

const GOLDEN_VECTORS_PATH =
  'C:\\Users\\HieuLM\\.gemini\\antigravity\\brain\\fb7d80e8-391e-45af-860f-7b5c37420a05\\scratch\\skygarden_golden_vectors.json';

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
  marketSample: Record<string, number>;
  gold: number;
  starDust: number;
  gems: number;
  level: number;
  xp: number;
  prosperityScore: number;
  plots: GoldenPlot[];
}

describe('Sky Garden (Vuon May) Deterministic Engine - Bit-Exact Go Parity & 520-Seed 72h Fuzz', () => {
  it('matches catalog counts verbatim (6 tiers, 24 plants incl. 8 hybrids, 12 pots, 6 machines, 18 products, 4 pets, 4 NPCs)', () => {
    assert.equal(PLANT_CATALOG.length, 24);
    assert.equal(HYBRID_PLANTS.length, 8);
    assert.equal(POT_CATALOG.length, 12);
    assert.equal(MACHINE_CATALOG.length, 6);
    assert.equal(PRODUCT_CATALOG.length, 18);
    assert.equal(PET_CATALOG.length, 4);
    assert.equal(NPC_NEIGHBORS.length, 4);
  });

  it('produces bit-exact 0-drift parity against Go golden vectors across all 5 seeds + 72h catchup', () => {
    assert.equal(
      fs.existsSync(GOLDEN_VECTORS_PATH),
      true,
      `Expected Go golden vectors file at ${GOLDEN_VECTORS_PATH}`,
    );
    const parsed = JSON.parse(fs.readFileSync(GOLDEN_VECTORS_PATH, 'utf8')) as {
      contractVersion: string;
      vectors: GoldenVector[];
    };
    assert.equal(parsed.contractVersion, 'skygarden-v1');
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

      const mktEpoch = floorDiv(vec.endSec, MARKET_EPOCH_SEC);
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
      applyGardenAction(
        g,
        { actionId: 'g6', type: 'harvest', plotIndex: 0 },
        tMid,
      );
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

      // Verify 1 big 72h jump == 1000 incremental ticks == Go vector bit-for-bit!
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
  });

  it('proves 100% reachability of all 8 secret hybrids and all 18 crafted machine products', () => {
    let now = 1_760_100_000;
    const g = createGardenState('artisan', 'Nghệ Nhân', 'zen_garden', 777, now);
    g.gold = 500_000;
    g.unlockedTiers = NUM_TIERS;
    for (const p of PLANT_CATALOG) {
      if (!p.isHybrid) g.crops[p.id] = 10;
    }

    // Breed all 8 hybrids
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
    assert.equal(g.stats.hybridsBred, 8);

    // Buy all 6 machines and craft all 18 products
    for (const m of MACHINE_CATALOG) {
      const bought = applyGardenAction(
        g,
        { type: 'buy_machine', machineId: m.id },
        now,
      );
      assert.equal(bought.ok, true, `buy_machine failed for ${m.id}`);
    }
    for (const pr of PRODUCT_CATALOG) {
      const started = applyGardenAction(
        g,
        { type: 'start_craft', recipeId: pr.id },
        now,
      );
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
    assert.equal(g.stats.productsCrafted, 18);
  });

  it('enforces idempotent actionId, anti-double-harvest, anti-double-steal, and multiplayer match finish', () => {
    const startSec = 1_760_200_000;
    const g = createGardenState('u1', 'Player 1', 'zen_garden', 42, startSec);
    advanceGarden(g, startSec, startSec + 60);

    // First harvest succeeds; same actionId deduplicates; second distinct actionId fails (no double harvest)
    const h1 = applyGardenAction(
      g,
      { actionId: 'harv-1', type: 'harvest', plotIndex: 0 },
      startSec + 60,
    );
    assert.equal(h1.ok, true);
    const cropsAfterFirst = g.crops.sunflower ?? 0;

    const hDup = applyGardenAction(
      g,
      { actionId: 'harv-1', type: 'harvest', plotIndex: 0 },
      startSec + 61,
    );
    assert.equal(hDup.ok, true);
    if (hDup.ok) assert.equal(hDup.result.deduplicated, true);
    assert.equal(g.crops.sunflower, cropsAfterFirst);

    const h2 = applyGardenAction(
      g,
      { actionId: 'harv-2', type: 'harvest', plotIndex: 0 },
      startSec + 62,
    );
    assert.equal(h2.ok, false);

    // Anti-double-steal on NPC garden
    const npc = buildNpcGarden(NPC_NEIGHBORS[0].targetId, startSec);
    assert.ok(npc);
    const ripeIdx = npc.plots.findIndex(
      (pl) => pl.plantId && pl.progress >= PROGRESS_MAX && !pl.stealLocked,
    );
    assert.ok(ripeIdx >= 0);
    const s1 = interactNeighbor(
      g,
      npc,
      { actionId: 'steal-1', action: 'steal', plotIndex: ripeIdx },
      startSec + 65,
    );
    assert.equal(s1.ok, true);
    const s2 = interactNeighbor(
      g,
      npc,
      { actionId: 'steal-2', action: 'steal', plotIndex: ripeIdx },
      startSec + 66,
    );
    assert.equal(s2.ok, false);

    // Multiplayer Harvest Festival room finishes cleanly
    const room = createSkyGardenRoomGame({
      matchId: 'sg-test-room',
      mode: 'harvest_festival',
      playerName: 'Player 1',
      playerId: 'u1',
      playerCount: 3,
      durationSec: 180,
      nowSec: startSec,
    });
    const rAct = applySkyGardenRoomAction(
      room,
      'u1',
      { type: 'harvest', plotIndex: 0 },
      startSec + 20,
    );
    assert.equal(rAct.ok, true);
    const finished = tickSkyGardenRoomGame(room, startSec + 185);
    assert.equal(finished, true);
    assert.equal(room.phase, 'finished');
    assert.equal(room.finalStandings.length, 3);
  });

  it('passes 520 randomized 72-hour virtual-time fuzz scenarios with 0 invariant violations & 0 catchup drift', () => {
    const TOTAL_SEEDS = 520;
    const BASE_TS = 1_760_500_000;
    const JUMP_72H = 72 * 3600;

    for (let sIdx = 1; sIdx <= TOTAL_SEEDS; sIdx += 1) {
      const seed = skyHash32(0x2026cafe, sIdx);
      const g = createGardenState(`fuzz-${sIdx}`, 'Fuzzer', 'zen_garden', seed, BASE_TS);
      let now = BASE_TS;

      // Run 8 deterministic pseudo-random player actions across planting, watering, harvesting, enhancing, selling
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
          applyGardenAction(
            g,
            { type: 'plant', plotIndex, plantId: choices[(roll >>> 4) % 3] },
            now,
          );
        } else if (pl.plantId && !pl.watered) {
          applyGardenAction(g, { type: 'water', plotIndex }, now);
        } else if (step % 3 === 0) {
          applyGardenAction(g, { type: 'enhance_pot', plotIndex }, now);
        } else {
          const firstCrop = Object.keys(g.crops)[0];
          if (firstCrop) {
            applyGardenAction(
              g,
              { type: 'sell_market', itemId: firstCrop, itemKind: 'crop', quantity: 1 },
              now,
            );
          }
        }
      }

      // 72h jump parity vs 36 sliced steps (every 2h)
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
      assert.ok(g.gold >= 0);
      assert.ok(g.starDust >= 0);
      assert.ok(g.gems >= 0);
      assert.ok(g.xp >= 0);
      assert.ok(g.unlockedTiers >= 1 && g.unlockedTiers <= NUM_TIERS);
      for (const pl of g.plots) {
        assert.ok(pl.potLevel >= 0 && pl.potLevel <= MAX_POT_LEVEL);
        assert.ok(pl.progress >= 0 && pl.progress <= PROGRESS_MAX);
      }
      for (const map of [g.seeds, g.crops, g.rareCrops, g.sparePots, g.gemsBag, g.products]) {
        for (const v of Object.values(map)) {
          assert.ok(v >= 0);
        }
      }
    }
  });

  it('maps all 12 assets, 7 sprite sheets, biome backdrops, and unique valid sprite cells across every SkyGarden item', () => {
    assert.equal(Object.keys(SKYGARDEN_ASSETS).length, 12);
    assert.equal(Object.keys(SKYGARDEN_SHEET_URLS).length, 7);
    assert.equal(TIER_SIGNATURE_PLANT_IDS.length, 6);
    assert.equal(GUIDE_STEPS_VI.length, 4);

    assert.equal(getTierBackdropUrl(0), SKYGARDEN_ASSETS.backdrop);
    assert.equal(getTierBackdropUrl(1), SKYGARDEN_ASSETS.backdrop);
    assert.equal(getTierBackdropUrl(2), SKYGARDEN_ASSETS.backdropSunset);
    assert.equal(getTierBackdropUrl(3), SKYGARDEN_ASSETS.backdropSunset);
    assert.equal(getTierBackdropUrl(4), SKYGARDEN_ASSETS.backdropCosmos);
    assert.equal(getTierBackdropUrl(5), SKYGARDEN_ASSETS.backdropCosmos);

    const allCells: Array<{ label: string; cell: SpriteCell }> = [
      ...PLANT_CATALOG.map((p) => ({ label: `plant:${p.id}`, cell: p.sprite })),
      ...POT_CATALOG.map((p) => ({ label: `pot:${p.id}`, cell: p.sprite })),
      ...PET_CATALOG.map((p) => ({ label: `pet:${p.id}`, cell: p.sprite })),
      ...MACHINE_CATALOG.map((m) => ({ label: `machine:${m.id}`, cell: m.sprite })),
      ...Object.entries(PROP_SPRITES).map(([k, cell]) => ({ label: `prop:${k}`, cell })),
      ...PRODUCT_CATALOG.map((pr) => ({ label: `product:${pr.id}`, cell: pr.sprite })),
      ...GEM_CATALOG.map((g) => ({ label: `gem:${g.id}`, cell: g.sprite })),
      ...Object.values(WEATHER_CATALOG).map((w) => ({ label: `weather:${w.id}`, cell: w.sprite })),
      ...Object.entries(TOOL_SPRITES).map(([k, cell]) => ({ label: `tool:${k}`, cell })),
      ...Object.entries(UI_ICON_SPRITES).map(([k, cell]) => ({ label: `ui:${k}`, cell })),
      ...NPC_NEIGHBORS.map((n) => ({ label: `npc:${n.targetId}`, cell: n.sprite })),
      ...SKYGARDEN_MODE_LIST.map((m) => ({ label: `mode:${m.id}`, cell: m.sprite })),
      ...Object.entries(GUIDE_STEP_SPRITES).map(([k, cell]) => ({ label: `guide:${k}`, cell })),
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
    assert.equal(seen.size, 95);
  });

  it('computes context-aware guided next hints and SSR-renders illustrated drawers, HUD, and 4-step guide with zero <select>', () => {
    const startSec = 1_760_600_000;
    const g = createGardenState('ui-tester', 'Người Chơi', 'zen_garden', 99, startSec);

    // Initially plot 0 has growing sunflower (unwatered) and plots 2/3 are potted & empty -> empty potted plot takes priority #5
    const hEmpty = computeSkyGardenNextHint(g, 2);
    assert.equal(hEmpty.targetTab, 'shop');
    assert.equal(hEmpty.targetPlotIndex, 2);

    // Pest on plot 0 escalates to priority #2
    g.plots[0].pest = 'bug';
    const hPest = computeSkyGardenNextHint(g, 2);
    assert.equal(hPest.tone, 'rose');
    assert.equal(hPest.targetPlotIndex, 0);

    // Ripe plot 0 escalates to priority #1
    g.plots[0].progress = PROGRESS_MAX;
    const hHarvest = computeSkyGardenNextHint(g, 2);
    assert.equal(hHarvest.targetPlotIndex, 0);
    assert.ok(hHarvest.titleVi.includes('thu hoạch'));

    // SSR render all 6 drawer tabs, Top HUD, and 4-Step Guide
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
        assert.equal(html.includes('<select'), false, 'Hybrid tab must use visual crop pickers, not <select>');
      }
      if (tab === 'machines') {
        assert.ok(html.includes('products-sheet.webp'), 'Machines tab must render painted product sprites');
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
        nextHint: hHarvest,
        onToggleGuide: () => undefined,
        onToggleMute: () => undefined,
        onFinishSoloEarly: () => undefined,
        onExit: () => undefined,
        onFollowHint: () => undefined,
        onOpenPetTab: () => undefined,
      }),
    );
    assert.ok(hudHtml.includes('gems-tools-weather-sheet.webp'));
    assert.ok(hudHtml.includes('npcs-modes-sheet.webp'));
    assert.ok(hudHtml.includes('Gợi ý bước tiếp theo'));

    const guideHtml = renderToStaticMarkup(
      React.createElement(SkyGardenFourStepGuide),
    );
    assert.ok(guideHtml.includes('Gieo Hạt'));
    assert.ok(guideHtml.includes('Khinh Khí Cầu'));
  });
});
